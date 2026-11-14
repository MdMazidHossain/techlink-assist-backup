import { Module } from '@nestjs/common';
import { PayrollController } from './payroll.controller';
import { PayrollService } from './payroll.service';
import { AttendanceModule } from '../attendance/attendance.module';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [AttendanceModule, EmailModule],
  controllers: [PayrollController],
  providers: [PayrollService],
})
export class PayrollModule {}