import { Module } from '@nestjs/common';
import { IspPackagesController } from './isp-packages.controller';
import { IspSubscribersController } from './isp-subscribers.controller';
import { IspBillingController } from './isp-billing.controller';
import { IspRoutersController } from './isp-routers.controller';
import { IspOltsController } from './isp-olts.controller';
import { IspMonitoringController } from './isp-monitoring.controller';
import { MikrotikService } from './mikrotik.service';

@Module({
  controllers: [
    IspPackagesController,
    IspSubscribersController,
    IspBillingController,
    IspRoutersController,
    IspOltsController,
    IspMonitoringController,
  ],
  providers: [MikrotikService],
})
export class IspModule {}
