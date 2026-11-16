import { Module } from '@nestjs/common';
import { AttendanceRequestsController } from './attendance-requests.controller';
import { AttendanceRequestsService } from './attendance-requests.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AttendanceRequestsController],
  providers: [AttendanceRequestsService],
})
export class AttendanceRequestsModule {}