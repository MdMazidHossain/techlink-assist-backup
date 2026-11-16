import { Module } from '@nestjs/common';
import { EmailModule } from '../email/email.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { RecruitmentService } from './recruitment.service';
import { RecruitmentController } from './recruitment.controller';
import { CareersPublicController } from './careers-public.controller';

@Module({
  imports: [EmailModule, NotificationsModule],
  controllers: [RecruitmentController, CareersPublicController],
  providers: [RecruitmentService],
})
export class RecruitmentModule {}