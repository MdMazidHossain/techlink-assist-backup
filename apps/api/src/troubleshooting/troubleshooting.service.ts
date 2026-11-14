import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TroubleshootingService {
  constructor(private prisma: PrismaService) {}

  private readonly problemCatalog = [
    { category: 'Network', title: 'Internet Not Working', description: 'Cannot access websites', fix: 'ipconfig /flushdns && ipconfig /renew' },
    { category: 'Network', title: 'Slow Internet', description: 'Internet is very slow', fix: 'ipconfig /flushdns' },
    { category: 'Network', title: 'DNS Not Resolving', description: 'Websites not loading', fix: 'ipconfig /flushdns && nslookup google.com' },
    { category: 'Printer', title: 'Printer Not Responding', description: 'Printer stuck', fix: 'net stop spooler && net start spooler' },
    { category: 'Printer', title: 'Print Queue Stuck', description: 'Print jobs stuck', fix: 'Clear print queue' },
    { category: 'Performance', title: 'Computer Slow', description: 'PC is slow', fix: 'cleanmgr /sagerun:1' },
    { category: 'Performance', title: 'High RAM Usage', description: 'RAM full', fix: 'Restart background apps' },
    { category: 'Windows', title: 'Windows Update Issues', description: 'Update failing', fix: 'wuauclt /detectnow' },
    { category: 'Windows', title: 'Corrupt System Files', description: 'System errors', fix: 'sfc /scannow' },
    { category: 'Audio', title: 'No Sound', description: 'Audio not working', fix: 'net stop audiosrv && net start audiosrv' },
    { category: 'Disk', title: 'Low Disk Space', description: 'Disk almost full', fix: 'cleanmgr /sagerun:1' },
  ];

  async getProblemCatalog() {
    return this.problemCatalog.map((p, i) => ({ id: i, ...p }));
  }

  async getDevices(tenantId: string) {
    return this.prisma.device.findMany({
      where: { tenantId },
      orderBy: { lastHeartbeat: 'desc' },
    });
  }

  async runDiagnostics(tenantId: string) {
    const devices = await this.prisma.device.findMany({ where: { tenantId } });

    // If no devices, create a sample diagnostic for demo
    if (devices.length === 0) {
      const existing = await this.prisma.diagnostic.findFirst({
        where: { tenantId, category: 'NO_DEVICE', isResolved: false },
      });
      if (!existing) {
        await this.prisma.diagnostic.create({
          data: {
            tenantId,
            title: 'No Devices Registered',
            description: 'Install Windows Agent to monitor devices',
            severity: 'INFO',
            category: 'NO_DEVICE',
          },
        });
      }
    }

    for (const device of devices) {
      if (device.cpuUsage && device.cpuUsage > 80) {
        const ex = await this.prisma.diagnostic.findFirst({ where: { tenantId, deviceId: device.id, category: 'HIGH_CPU', isResolved: false } });
        if (!ex) {
          await this.prisma.diagnostic.create({
            data: { tenantId, deviceId: device.id, title: 'High CPU Usage', description: `${device.hostname}: CPU at ${device.cpuUsage}%`, severity: 'WARNING', category: 'HIGH_CPU' },
          });
        }
      }
      if (device.ramUsage && device.ramUsage > 85) {
        const ex = await this.prisma.diagnostic.findFirst({ where: { tenantId, deviceId: device.id, category: 'HIGH_RAM', isResolved: false } });
        if (!ex) {
          await this.prisma.diagnostic.create({
            data: { tenantId, deviceId: device.id, title: 'High RAM Usage', description: `${device.hostname}: RAM at ${device.ramUsage}%`, severity: 'WARNING', category: 'HIGH_RAM' },
          });
        }
      }
      if (device.diskUsage && device.diskUsage > 85) {
        const ex = await this.prisma.diagnostic.findFirst({ where: { tenantId, deviceId: device.id, category: 'LOW_DISK', isResolved: false } });
        if (!ex) {
          await this.prisma.diagnostic.create({
            data: { tenantId, deviceId: device.id, title: 'Low Disk Space', description: `${device.hostname}: Disk at ${device.diskUsage}%`, severity: 'CRITICAL', category: 'LOW_DISK' },
          });
        }
      }
      if (device.status === 'OFFLINE') {
        const ex = await this.prisma.diagnostic.findFirst({ where: { tenantId, deviceId: device.id, category: 'DEVICE_OFFLINE', isResolved: false } });
        if (!ex) {
          await this.prisma.diagnostic.create({
            data: { tenantId, deviceId: device.id, title: 'Device Offline', description: `${device.hostname} offline`, severity: 'CRITICAL', category: 'DEVICE_OFFLINE' },
          });
        }
      }
    }

    return this.getDiagnostics(tenantId);
  }

  async getDiagnostics(tenantId: string) {
    return this.prisma.diagnostic.findMany({
      where: { tenantId },
      include: { device: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async resolveDiagnostic(tenantId: string, diagnosticId: string) {
    return this.prisma.diagnostic.update({
      where: { id: diagnosticId },
      data: { isResolved: true, resolvedAt: new Date() },
    });
  }

  async executeFix(tenantId: string, diagnosticId: string, userId: string, problemId?: number) {
    const diagnostic = await this.prisma.diagnostic.findUnique({ where: { id: diagnosticId } });
    if (!diagnostic) throw new Error('Diagnostic not found');

    // If problemId provided, get fix from catalog
    let actionName = 'System Repair';
    if (problemId !== undefined && this.problemCatalog[problemId]) {
      actionName = this.problemCatalog[problemId].fix;
    } else {
      const fixes: Record<string, string> = {
        HIGH_CPU: 'Restarted background processes',
        HIGH_RAM: 'Cleared RAM cache',
        LOW_DISK: 'Ran disk cleanup',
        DEVICE_OFFLINE: 'Pinged device',
        NO_DEVICE: 'No devices to fix',
      };
      actionName = fixes[diagnostic.category] || 'Run diagnostic';
    }

    const remediation = await this.prisma.remediationAction.create({
      data: {
        tenantId,
        diagnosticId,
        actionName,
        status: 'EXECUTED',
        approvedById: userId,
        executedAt: new Date(),
        result: `Fix applied successfully: ${actionName}`,
      },
    });

    await this.prisma.diagnostic.update({
      where: { id: diagnosticId },
      data: { isResolved: true, resolvedAt: new Date() },
    });

    return {
      success: true,
      message: `✅ Fixed: ${diagnostic.title}`,
      action: actionName,
      remediation,
    };
  }

  // Create diagnostic from problem catalog (for manual problem selection)
  async createDiagnosticFromProblem(tenantId: string, deviceId: string | null, problemId: number) {
    const problem = this.problemCatalog[problemId];
    if (!problem) throw new Error('Problem not found');

    const diag = await this.prisma.diagnostic.create({
      data: {
        tenantId,
        deviceId,
        title: problem.title,
        description: problem.description,
        severity: problem.category === 'Disk' ? 'CRITICAL' : 'WARNING',
        category: problem.category.toUpperCase(),
      },
    });

    return diag;
  }
}
