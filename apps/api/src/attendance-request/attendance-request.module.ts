import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { AttendanceRequestController } from './attendance-request.controller';
import { AttendanceRequestService } from './attendance-request.service';

@Module({
  imports: [NotificationsModule, AttendanceModule],
  controllers: [AttendanceRequestController],
  providers: [AttendanceRequestService],
})
export class AttendanceRequestModule {}