/** @odoo-module **/

import { calendarView } from '@web/views/calendar/calendar_view';

import { TimeOffCalendarController, TimeOffReportCalendarController } from './calendar_controller';
import { TimeOffCalendarModel } from './calendar_model';
import { TimeOffCalendarRenderer, TimeOffDashboardCalendarRenderer } from './calendar_renderer';

// Import the correct sub-renderer that manages the monthly calendar grid layout
import { TimeOffCalendarCommonRenderer } from './common/calendar_common_renderer';

import { registry } from '@web/core/registry';
import { user } from "@web/core/user";
import { useService } from "@web/core/utils/hooks";
import { onWillStart } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";

class TimeOffCalendarControllerHrLeave extends TimeOffCalendarController {
    setup() {
        super.setup();
        this.actionService = useService("action");
        onWillStart(async () => {
            this.canCreateGroupTimeOff = await user.hasGroup("hr_holidays.group_hr_holidays_responsible");
        });
    }

    async onNewGroupTimeOff() {
        await this.actionService.doAction("hr_holidays.action_hr_leave_generate_multi_wizard");
    }
}

const TimeOffCalendarView = {
    ...calendarView,
    Controller: TimeOffCalendarController,
    Renderer: TimeOffCalendarRenderer,
    Model: TimeOffCalendarModel,
}

const TimeOffCalendarHrLeaveView = {
    ...TimeOffCalendarView,
    Controller: TimeOffCalendarControllerHrLeave,
    buttonTemplate: "hr_holidays.CalendarView.Buttons",
}

// ==================== 1. MODEL PATCH WITH NOTIFY TRIGGER ====================
patch(TimeOffCalendarModel.prototype, {
    async load(params) {
        // Let Odoo complete its default view calculations first
        await super.load(...arguments);

        try {
            const start = params.start || this.data?.range?.start;
            const end = params.end || this.data?.range?.end;

            const employeeId = params.context?.default_employee_id || 
                             this.env?.searchModel?.context?.default_employee_id ||
                             this.metadata?.context?.default_employee_id;

            if (start && end && employeeId) {
                const startStr = typeof start.toFormat === 'function' ? start.toFormat("yyyy-MM-dd HH:mm:ss") : start;
                const endStr = typeof end.toFormat === 'function' ? end.toFormat("yyyy-MM-dd HH:mm:ss") : end;

                const unavailabilities = await this.orm.call(
                    "hr.leave",
                    "get_employee_unavailabilities",
                    [startStr, endStr, employeeId]
                );

                this.unavailabilitiesRecords = unavailabilities || [];
                
                // CRITICAL FIX: Explicitly alert the model listeners that state data changed.
                // This forces FullCalendar to immediately re-evaluate the layout options with the data present.
                this.notify();
            }
        } catch (error) {
            console.error("Failed to append unavailabilities to calendar view:", error);
            this.unavailabilitiesRecords = [];
        }
    }
});

// ==================== 2. RENDERING PATCH INJECTING NATIVE CLASS ====================
patch(TimeOffCalendarCommonRenderer.prototype, {
    get options() {
        const options = super.options || {};

        options.dayCellClassNames = (arg) => {
            const unavailabilities = this.props.model?.unavailabilitiesRecords || [];
            
            const pad = (n) => String(n).padStart(2, '0');
            const localStr = `${arg.date.getFullYear()}-${pad(arg.date.getMonth() + 1)}-${pad(arg.date.getDate())}`;

            let isUnavailable = false;

            for (const slot of unavailabilities) {
                let backendText = slot.date_from; // e.g., "2026-06-06 00:00:00"

                if (backendText) {
                    let backendDateOnly = backendText.slice(0, 10);

                    if (localStr === backendDateOnly) {
                        isUnavailable = true; 
                        break;                
                    }
                }
            }

            if (isUnavailable === true) {
                return ['fc-day-disabled'];
            }
    return [];
};

        return options;
    }
});

registry.category('views').add('time_off_calendar', TimeOffCalendarView);
registry.category('views').add('time_off_calendar_hr_leave', TimeOffCalendarHrLeaveView);
registry.category('views').add('time_off_calendar_dashboard', {
    ...TimeOffCalendarView,
    Renderer: TimeOffDashboardCalendarRenderer,
});
registry.category('views').add('time_off_report_calendar', {
    ...TimeOffCalendarView,
    Controller: TimeOffReportCalendarController,
});