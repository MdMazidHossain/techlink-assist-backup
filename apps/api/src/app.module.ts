import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './prisma/prisma.module';
import { UsersModule } from './users/users.module';
import { AssetsModule } from './assets/assets.module';
import { DevicesModule } from './devices/devices.module';
import { BillingModule } from './billing/billing.module';
import { TroubleshootingModule } from './troubleshooting/troubleshooting.module';
import { Phase8Module } from './phase8/phase8.module';
import { TicketsModule } from './tickets/tickets.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SuperAdminModule } from './superadmin/superadmin.module';
import { ReportsModule } from './reports/reports.module';
import { OrganizationModule } from './organization/organization.module';
import { ChatModule } from './chat/chat.module';
import { ServiceCatalogModule } from './service-catalog/service-catalog.module';
import { LeaveModule } from './leave/leave.module';
import { InventoryModule } from './inventory/inventory.module';
import { EmailModule } from './email/email.module';
import { AuditModule } from './audit/audit.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { SupportModule } from './support/support.module';
import { EmailCampaignModule } from './email-campaign/email-campaign.module';
import { InventoryRequestModule } from './inventory/inventory-request.module';
import { AttendanceModule } from './attendance/attendance.module';
import { PayrollModule } from './payroll/payroll.module';
import { AttendanceRequestModule } from './attendance-request/attendance-request.module';
import { ProfileModule } from './profile/profile.module';
import { CompanyModule } from './company/company.module';

import { RecruitmentModule } from './recruitment/recruitment.module';
import { ModulesModule } from './modules/modules.module';
import { IspModule } from './isp/isp.module';

@Module({
  
imports: [
    ModulesModule,
    IspModule,
    AttendanceRequestModule,
    RecruitmentModule,
    PrismaModule,
    AttendanceRequestModule,
    HealthModule,
    AuthModule,
    UsersModule,
    AssetsModule,
    DevicesModule,
    BillingModule,
    TroubleshootingModule,
    Phase8Module,
    TicketsModule,
    NotificationsModule,
    SuperAdminModule,
    ReportsModule,
    OrganizationModule,
    ChatModule,
    ServiceCatalogModule,
    LeaveModule,
    InventoryModule,
    EmailModule,
    AuditModule,
    DashboardModule, SupportModule, EmailCampaignModule, InventoryRequestModule, AttendanceModule, PayrollModule, ProfileModule, CompanyModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}






