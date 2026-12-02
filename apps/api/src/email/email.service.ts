import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PrismaService } from '../prisma/prisma.service';
import { decryptText } from '../common/crypto.util';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;
  private readonly logger = new Logger(EmailService.name);
  private readonly systemEmail = process.env.SMTP_USER || 'noreply@techlinkassist.work.gd';

  constructor(private readonly prisma: PrismaService) {
    const isConfigured = process.env.SMTP_HOST && process.env.SMTP_USER;
    if (isConfigured) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
    } else {
      this.transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        auth: { user: 'ethereal.user@ethereal.email', pass: 'ethereal_pass' },
      });
    }
  }

  private getSystemFrom(displayName = 'TechLink Assist'): string {
    const raw = process.env.SMTP_FROM || '';
    const match = raw.match(/<([^>]+)>/);
    const email = match ? match[1] : this.systemEmail;
    return `"${displayName.replace(/"/g, '')}" <${email}>`;
  }

  async sendEmail(to: string, subject: string, html: string): Promise<void> {
    try {
      if (!process.env.SMTP_HOST) return;
      await this.transporter.sendMail({ from: this.getSystemFrom('TechLink Assist'), to, subject: String(subject || '').replace(/^\s*\[TechLink Assist\]\s*/i, ''), html });
    } catch (err: any) {
      this.logger.error(`Failed to send email to ${to}: ${err.message}`);
    }
  }

  async sendTenantEmail(params: {
    tenantId: string;
    to: string;
    subject: string;
    html: string;
    senderEmail?: string;
    senderName?: string;
  }): Promise<void> {
    params.subject = String(params.subject || '').replace(/^\s*\[TechLink Assist\]\s*/i, '');
    this.logger.log('MAIL to=' + params.to + ' subject=' + JSON.stringify(params.subject));
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: params.tenantId },
      select: { name: true, smtpHost: true, smtpPort: true, smtpSecure: true, smtpUser: true, smtpPass: true, smtpFrom: true },
    });

    let fromName = tenant?.name || 'TechLink Assist';
    if (params.senderName) fromName = `${params.senderName} (${fromName})`;

    if (tenant?.smtpHost && tenant?.smtpUser && tenant?.smtpPass) {
      const customTransporter = nodemailer.createTransport({
        host: tenant.smtpHost,
        port: tenant.smtpPort || 587,
        secure: Boolean(tenant.smtpSecure),
        auth: { user: tenant.smtpUser, pass: decryptText(tenant.smtpPass) },
      });
      const fromAddress = tenant.smtpFrom || `"${fromName.replace(/"/g, '')}" <${tenant.smtpUser}>`;
      await customTransporter.sendMail({
        from: fromAddress,
        replyTo: params.senderEmail || tenant.smtpUser,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });
      return;
    }

    if (!process.env.SMTP_HOST) return;
    await this.transporter.sendMail({
      from: this.getSystemFrom(fromName),
      replyTo: params.senderEmail,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
  }

  async testSmtpConnection(config: any): Promise<void> {
    const transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: Number(config.smtpPort) || 587,
      secure: Boolean(config.smtpSecure),
      auth: { user: config.smtpUser, pass: config.smtpPass },
    });
    await transporter.verify();
    await transporter.sendMail({
      from: config.smtpFrom || config.smtpUser,
      to: config.testTo,
      subject: 'SMTP Configuration Test',
      html: `<div style="font-family: Arial; padding: 20px;"><h3>Custom SMTP Connected Successfully!</h3></div>`,
    });
  }

  async sendTicketCreatedEmail(to: string, ticket: any, tenantId?: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>New Ticket: ${ticket.subject}</h2><p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p><p>${ticket.description}</p></div>`;
    if (tenantId) await this.sendTenantEmail({ tenantId, to, subject: `New Ticket: ${ticket.subject}`, html });
    else await this.sendEmail(to, `New Ticket: ${ticket.subject}`, html);
  }

  async sendTicketAssignedEmail(to: string, ticket: any, tenantId?: string, senderName?: string, senderEmail?: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>Ticket Assigned: ${ticket.subject}</h2><p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p></div>`;
    if (tenantId) await this.sendTenantEmail({ tenantId, to, subject: `Ticket Assigned: ${ticket.subject}`, html, senderName, senderEmail });
    else await this.sendEmail(to, `Ticket Assigned: ${ticket.subject}`, html);
  }

  async sendTicketStatusEmail(to: string, ticket: any, status: string, tenantId?: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>Ticket ${status}: ${ticket.subject}</h2><p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p></div>`;
    if (tenantId) await this.sendTenantEmail({ tenantId, to, subject: `Ticket ${status}: ${ticket.subject}`, html });
    else await this.sendEmail(to, `Ticket ${status}: ${ticket.subject}`, html);
  }

  async sendCommentEmail(to: string, ticket: any, comment: any, tenantId?: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>New Comment on ${ticket.subject}</h2><p>${comment.message}</p></div>`;
    if (tenantId) await this.sendTenantEmail({ tenantId, to, subject: `New Comment: ${ticket.subject}`, html });
    else await this.sendEmail(to, `New Comment: ${ticket.subject}`, html);
  }

  async sendLeaveStatusEmail(to: string, leave: any, status: string, tenantId?: string, senderName?: string, senderEmail?: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>Leave ${status}</h2><p>Type: ${leave.leaveType}</p><p>Dates: ${leave.startDate} to ${leave.endDate}</p></div>`;
    if (tenantId) await this.sendTenantEmail({ tenantId, to, subject: `Leave ${status}`, html, senderName, senderEmail });
    else await this.sendEmail(to, `Leave ${status}`, html);
  }

  async sendWelcomeEmail(to: string, user: any, tempPassword: string, tenantId?: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>Welcome ${user.firstName}</h2><p>Email: ${user.email}</p><p>Password: ${tempPassword}</p></div>`;
    if (tenantId) await this.sendTenantEmail({ tenantId, to, subject: 'Welcome! Your account is ready', html });
    else await this.sendEmail(to, 'Welcome! Your account is ready', html);
  }
}
