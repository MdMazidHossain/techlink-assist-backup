import { Module } from '@nestjs/common';
import { ServiceCatalogController } from './service-catalog.controller';
import { ServiceCatalogService } from './service-catalog.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { PermissionsGuard } from '../auth/guards/permissions.guard';

@Module({
  imports: [NotificationsModule],
  controllers: [ServiceCatalogController],
  providers: [ServiceCatalogService, PermissionsGuard],
  exports: [ServiceCatalogService],
})
export class ServiceCatalogModule {}
