import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RemediationService {
  constructor(private prisma: PrismaService) {}

  // Pre-defined safe actions
  private readonly actions = [
    {
      category: 'HIGH_RAM',
      title: 'Kill unused background apps',
      description: 'Close unused applications to free RAM',
      command: 'Close Top 5 memory consumers',
    },
    {
      category: 'HIGH_CPU',
      title: 'Restart Windows Explorer',
      description: 'Restart explorer.exe to reduce CPU load',
      command: 'taskkill /F /IM explorer.exe && start explorer.exe',
    },
    {
      category: 'LOW_DISK',
      title: 'Run Disk Cleanup',
      description: 'Clean temporary files and free disk space',
      command: 'cleanmgr /sagerun:1',
    },
    {
      category: 'DEVICE_OFFLINE',
      title: 'Ping device',
      description: 'Check if the device is reachable',
      command: 'ping -n 4 <hostname>',
    },
    {
      category: 'SERVICE_HEALTH',
      title: 'Check Windows Services',
      description: 'Restart common services (Print Spooler, Windows Update)',
      command: 'net stop spooler && net start spooler',
    },
  ];

  getAvailableActions(category: string) {
    return this.actions.filter((a) => a.category === category);
  }

  getAllActions() {
    return this.actions;
  }

  async executeRemediation(tenantId: string, diagnosticId: string, userId: string, actionIndex: number) {
    const diagnostic = await this.prisma.diagnostic.findUnique({ where: { id: diagnosticId } });
    if (!diagnostic) throw new Error('Diagnostic not found');

    const action = this.actions.find((a) => a.category === diagnostic.category);
    if (!action) throw new Error('No action available for this diagnostic');

    // Create remediation record (approved + executed immediately for demo)
    const remediation = await this.prisma.remediationAction.create({
      data: {
        tenantId,
        diagnosticId,
        actionName: action.title,
        status: 'EXECUTED',
        approvedById: userId,
        executedAt: new Date(),
        result: `Action executed: ${action.command} (simulated)`,
      },
    });

    // Mark diagnostic as resolved
    await this.prisma.diagnostic.update({
      where: { id: diagnosticId },
      data: { isResolved: true, resolvedAt: new Date() },
    });

    return { message: 'Remediation executed successfully', remediation };
  }
}
