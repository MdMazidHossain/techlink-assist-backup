import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AttendanceController } from './attendance.controller';
import { AttendanceExportController } from './attendance-export.controller';
import { AttendanceService } from './attendance.service';

@Module({
  imports: [NotificationsModule],
  controllers: [AttendanceController, AttendanceExportController],
  providers: [AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}