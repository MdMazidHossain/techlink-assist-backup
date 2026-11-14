import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

function ymdOf(d: any): string {
  return new Date(d).toISOString().slice(0, 10);
}

function addDays(dateStr: string, n: number): string {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// Every 30 minutes: remind employees whose approved leave ends tomorrow.
@Injectable()
export class LeaveReminderService implements OnModuleInit, OnModuleDestroy {
  private timer: ReturnType<typeof setInterval> | null = null;
  private first: ReturnType<typeof setTimeout> | null = null;
  private running = false;

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  onModuleInit() {
    this.first = setTimeout(() => { this.run(); }, 60 * 1000);
    this.timer = setInterval(() => { this.run(); }, 30 * 60 * 1000);
  }

  onModuleDestroy() {
    if (this.first) clearTimeout(this.first);
    if (this.timer) clearInterval(this.timer);
  }

  async run() {
    if (this.running) return;
    this.running = true;
    try {
      const now = Date.now();
      const leaves = await this.prisma.leaveRequest.findMany({
        where: {
          status: 'APPROVED',
          reminderSentAt: null,
          endDate: { gte: new Date(now - 2 * 86400000), lte: new Date(now + 3 * 86400000) },
        },
      });
      if (leaves.length === 0) return;

      const tenantIds = Array.from(new Set(leaves.map((l) => l.tenantId)));
      const settings = await this.prisma.attendanceSetting.findMany({ where: { tenantId: { in: tenantIds } } });
      const sMap = new Map<string, any>();
      settings.forEach((s) => sMap.set(s.tenantId, s));

      for (const l of leaves) {
        const s = sMap.get(l.tenantId);
        const enabled = s ? s.enableLeaveNotifications : true;
        if (!enabled) continue;

        const offset = s ? s.timezoneOffsetMinutes : 360;
        const todayStr = new Date(now + offset * 60000).toISOString().slice(0, 10);
        const startStr = ymdOf(l.startDate);
        const endStr = ymdOf(l.endDate);
        if (endStr <= startStr) continue; // one-day leave: nothing to remind
        if (todayStr < addDays(endStr, -1) || todayStr > endStr) continue;

        const pol = await this.prisma.leavePolicy.findFirst({ where: { tenantId: l.tenantId, leaveType: l.leaveType } });
        const typeName = pol ? pol.name : l.leaveType;
        try {
          await this.notifications.create(l.tenantId, l.userId, {
            type: 'SYSTEM',
            title: 'Leave Ending Soon',
            message: 'Reminder: your ' + typeName + ' ends on ' + endStr + '. Please be ready to resume work.',
            link: '/employee/leave',
          });
          await this.prisma.leaveRequest.update({ where: { id: l.id }, data: { reminderSentAt: new Date() } });
        } catch (e: any) {
          console.error('Leave reminder failed:', e);
        }
      }
    } catch (e: any) {
      console.error('Leave reminder run failed:', e);
    } finally {
      this.running = false;
    }
  }
}