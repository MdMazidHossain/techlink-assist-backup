import { Module } from '@nestjs/common';
import { IspPackagesController } from './isp-packages.controller';
import { IspSubscribersController } from './isp-subscribers.controller';
import { IspBillingController } from './isp-billing.controller';
import { IspRoutersController } from './isp-routers.controller';
import { IspOltsController } from './isp-olts.controller';
import { IspMonitoringController } from './isp-monitoring.controller';
import { IspSyncController } from './isp-sync.controller';
import { IspAlertsController } from './isp-alerts.controller';
import { MikrotikService } from './mikrotik.service';
import { IspSyncService } from './isp-sync.service';
import { IspMonitorService } from './isp-monitor.service';
import { OltPollerService } from './olt-poller.service';

@Module({
  controllers: [
    IspPackagesController,
    IspSubscribersController,
    IspBillingController,
    IspRoutersController,
    IspOltsController,
    IspMonitoringController,
    IspSyncController,
    IspAlertsController,
  ],
  providers: [MikrotikService, IspSyncService, IspMonitorService, OltPollerService],
})
export class IspModule {}
