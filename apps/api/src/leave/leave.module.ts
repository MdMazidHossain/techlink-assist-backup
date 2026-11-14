import { Module } from '@nestjs/common';
import { LeaveController } from './leave.controller';
import { LeavePolicyController } from './leave-policy.controller';
import { LeaveBalanceController } from './leave-balance.controller';
import { LeaveVisibilityController } from './leave-visibility.controller';
import { LeaveService } from './leave.service';
import { LeavePolicyService } from './leave-policy.service';
import { LeaveBalanceService } from './leave-balance.service';
import { LeaveReminderService } from './leave-reminder.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AttendanceModule } from '../attendance/attendance.module';

@Module({
  imports: [NotificationsModule, AttendanceModule],
  controllers: [LeaveController, LeavePolicyController, LeaveBalanceController, LeaveVisibilityController],
  providers: [LeaveService, LeavePolicyService, LeaveBalanceService, LeaveReminderService],
})
export class LeaveModule {}