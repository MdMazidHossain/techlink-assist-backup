import { Module } from '@nestjs/common';
import { InventoryRequestController } from './inventory-request.controller';
import { InventoryRequestService } from './inventory-request.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [InventoryRequestController],
  providers: [InventoryRequestService],
})
export class InventoryRequestModule {}
