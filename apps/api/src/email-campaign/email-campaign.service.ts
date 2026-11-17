import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';

@Injectable()
export class EmailCampaignService {
  private readonly logger = new Logger(EmailCampaignService.name);

  constructor(
    private prisma: PrismaService,
    private emailService: EmailService,
  ) {}

  async getAll(tenantId: string) {
    return this.prisma.emailCampaign.findMany({
      where: { tenantId },
      include: { _count: { select: { recipients: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getCampaign(tenantId: string, id: string) {
    const campaign = await this.prisma.emailCampaign.findFirst({
      where: { id, tenantId },
      include: { recipients: { orderBy: { sentAt: 'desc' } } },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');
    return campaign;
  }

  async getRecipientsPreview(tenantId: string, data: any) {
    this.logger.log(`Preview: type=${data.recipientType}, tenant=${tenantId}`);
    
    let recipients: any[] = [];

    try {
      if (data.recipientType === 'ALL') {
        recipients = await this.prisma.user.findMany({
          where: { tenantId, role: { not: 'SUPER_ADMIN' } },
          select: { id: true, email: true, firstName: true, lastName: true, role: true },
        });
      } 
      else if (data.recipientType === 'DEPARTMENT') {
        if (!data.departmentId) {
          this.logger.warn('No departmentId provided');
          return { count: 0, recipients: [] };
        }
        recipients = await this.prisma.user.findMany({
          where: { tenantId, departmentId: data.departmentId, role: { not: 'SUPER_ADMIN' } },
          select: { id: true, email: true, firstName: true, lastName: true, role: true },
        });
      } 
      else if (data.recipientType === 'ROLE') {
        if (!data.role) {
          this.logger.warn('No role provided');
          return { count: 0, recipients: [] };
        }
        recipients = await this.prisma.user.findMany({
          where: { tenantId, role: data.role as any },
          select: { id: true, email: true, firstName: true, lastName: true, role: true },
        });
      } 
      else if (data.recipientType === 'SPECIFIC') {
        if (Array.isArray(data.recipientIds) && data.recipientIds.length > 0) {
          recipients = await this.prisma.user.findMany({
            where: { tenantId, id: { in: data.recipientIds } },
            select: { id: true, email: true, firstName: true, lastName: true, role: true },
          });
        }
      } 
      else if (data.recipientType === 'MANUAL_EMAILS') {
        if (Array.isArray(data.manualEmails) && data.manualEmails.length > 0) {
          recipients = data.manualEmails
            .filter((e: string) => e && e.includes('@'))
            .map((email: string, i: number) => ({
              id: `manual-${i}`,
              email: email.trim(),
              firstName: email.split('@')[0],
              lastName: '',
              role: 'MANUAL',
            }));
        }
      }
    } catch (err: any) {
      this.logger.error(`Preview error: ${err.message}`);
    }

    this.logger.log(`Returning ${recipients.length} recipients`);
    return { count: recipients.length, recipients };
  }

  async create(tenantId: string, user: any, data: any) {
    if (!data.name || !data.subject || !data.body) {
      throw new BadRequestException('Name, subject, and body are required');
    }

    let recipients: any[] = [];

    if (data.recipientType === 'ALL') {
      const users = await this.prisma.user.findMany({
        where: { tenantId, role: { not: 'SUPER_ADMIN' } },
        select: { id: true, email: true, firstName: true, lastName: true },
      });
      recipients = users.map((u) => ({
        userId: u.id,
        email: u.email,
        name: `${u.firstName} ${u.lastName}`.trim() || u.email,
      }));
    } 
    else if (data.recipientType === 'DEPARTMENT') {
      if (!data.departmentId) throw new BadRequestException('Department required');
      const users = await this.prisma.user.findMany({
        where: { tenantId, departmentId: data.departmentId, role: { not: 'SUPER_ADMIN' } },
        select: { id: true, email: true, firstName: true, lastName: true },
      });
      recipients = users.map((u) => ({
        userId: u.id,
        email: u.email,
        name: `${u.firstName} ${u.lastName}`.trim() || u.email,
      }));
    } 
    else if (data.recipientType === 'ROLE') {
      if (!data.role) throw new BadRequestException('Role required');
      const users = await this.prisma.user.findMany({
        where: { tenantId, role: data.role as any },
        select: { id: true, email: true, firstName: true, lastName: true },
      });
      recipients = users.map((u) => ({
        userId: u.id,
        email: u.email,
        name: `${u.firstName} ${u.lastName}`.trim() || u.email,
      }));
    } 
    else if (data.recipientType === 'SPECIFIC') {
      const ids = Array.isArray(data.recipientIds) ? data.recipientIds.filter((id: string) => id && id.trim()) : [];
      if (ids.length === 0) throw new BadRequestException('At least one user required');
      const users = await this.prisma.user.findMany({
        where: { tenantId, id: { in: ids } },
        select: { id: true, email: true, firstName: true, lastName: true },
      });
      recipients = users.map((u) => ({
        userId: u.id,
        email: u.email,
        name: `${u.firstName} ${u.lastName}`.trim() || u.email,
      }));
    } 
    else if (data.recipientType === 'MANUAL_EMAILS') {
      const manualEmails = Array.isArray(data.manualEmails) ? data.manualEmails.filter((e: string) => e && e.includes('@')) : [];
      if (manualEmails.length === 0) throw new BadRequestException('At least one email required');
      recipients = manualEmails.map((email: string) => ({
        userId: null,
        email: email.trim(),
        name: email.split('@')[0],
      }));
    }

    if (recipients.length === 0) throw new BadRequestException('No recipients found');

    return this.prisma.emailCampaign.create({
      data: {
        tenantId,
        name: data.name,
        subject: data.subject,
        body: data.body,
        recipientType: data.recipientType,
        recipientIds: data.recipientIds || [],
        departmentId: data.departmentId || null,
        role: data.role || null,
        status: 'DRAFT',
        createdById: user.userId,
        createdByName: user.email,
        recipients: {
          create: recipients.map((r: any) => ({
            userId: r.userId,
            email: r.email,
            name: r.name,
            status: 'PENDING',
          })),
        },
      },
      include: { recipients: true },
    });
  }

  async sendCampaign(tenantId: string, id: string, sender?: any) {
    const campaign = await this.prisma.emailCampaign.findFirst({
      where: { id, tenantId },
      include: { recipients: true },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');
    if (campaign.status === 'SENT') throw new BadRequestException('Campaign already sent');

    await this.prisma.emailCampaign.update({ where: { id }, data: { status: 'SENDING' } });

    let sentCount = 0;
    let failedCount = 0;

    for (const recipient of campaign.recipients) {
      try {
        await this.emailService.sendTenantEmail({ tenantId, to: recipient.email, subject: campaign.subject, html: campaign.body, senderEmail: sender?.email || campaign.createdByName });
        await this.prisma.emailRecipient.update({ where: { id: recipient.id }, data: { status: 'SENT', sentAt: new Date() } });
        sentCount++;
      } catch (err: any) {
        await this.prisma.emailRecipient.update({ where: { id: recipient.id }, data: { status: 'FAILED', error: err.message } });
        failedCount++;
      }
    }

    return this.prisma.emailCampaign.update({
      where: { id },
      data: {
        status: failedCount === campaign.recipients.length ? 'FAILED' : 'SENT',
        sentCount,
        failedCount,
        sentAt: new Date(),
      },
    });
  }

  async deleteCampaign(tenantId: string, id: string) {
    return this.prisma.emailCampaign.delete({ where: { id } });
  }
}
