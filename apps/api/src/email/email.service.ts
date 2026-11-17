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
      await this.transporter.sendMail({ from: this.getSystemFrom('TechLink Assist'), to, subject, html });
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
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: params.tenantId },
      select: { name: true, smtpHost: true, smtpPort: true, smtpSecure: true, smtpUser: true, smtpPass: true, smtpFrom: true },
    });

    if (tenant?.smtpHost && tenant?.smtpUser && tenant?.smtpPass) {
      const customTransporter = nodemailer.createTransport({
        host: tenant.smtpHost,
        port: tenant.smtpPort || 587,
        secure: Boolean(tenant.smtpSecure),
        auth: { user: tenant.smtpUser, pass: decryptText(tenant.smtpPass) },
      });
      const fromLabel = params.senderName ? `${params.senderName} (${tenant.name})` : tenant.name;
      const fromAddress = tenant.smtpFrom || `"${fromLabel.replace(/"/g, '')}" <${tenant.smtpUser}>`;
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
    const displayName = tenant?.name ? `${tenant.name} via TechLink Assist` : 'TechLink Assist';
    await this.transporter.sendMail({
      from: this.getSystemFrom(displayName),
      replyTo: params.senderEmail,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
  }

  async testSmtpConnection(config: {
    smtpHost: string;
    smtpPort: number;
    smtpSecure: boolean;
    smtpUser: string;
    smtpPass: string;
    smtpFrom?: string;
    testTo: string;
  }): Promise<void> {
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
      subject: 'SMTP Configuration Test - TechLink Assist',
      html: `<div style="font-family: Arial; padding: 20px;"><h3>Custom SMTP Connected Successfully!</h3><p>Your company emails will now be sent directly from <strong>${config.smtpUser}</strong>.</p></div>`,
    });
  }

  async sendTicketCreatedEmail(to: string, ticket: any): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>New Ticket: ${ticket.subject}</h2><p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p><p>${ticket.description}</p></div>`;
    await this.sendEmail(to, `[TechLink Assist] New Ticket: ${ticket.subject}`, html);
  }

  async sendTicketAssignedEmail(to: string, ticket: any): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>Ticket Assigned: ${ticket.subject}</h2><p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p></div>`;
    await this.sendEmail(to, `[TechLink Assist] Ticket Assigned: ${ticket.subject}`, html);
  }

  async sendTicketStatusEmail(to: string, ticket: any, status: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>Ticket ${status}: ${ticket.subject}</h2><p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p></div>`;
    await this.sendEmail(to, `[TechLink Assist] Ticket ${status}: ${ticket.subject}`, html);
  }

  async sendCommentEmail(to: string, ticket: any, comment: any): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>New Comment on ${ticket.subject}</h2><p>${comment.message}</p></div>`;
    await this.sendEmail(to, `[TechLink Assist] New Comment: ${ticket.subject}`, html);
  }

  async sendLeaveStatusEmail(to: string, leave: any, status: string, reason?: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>Leave ${status}</h2><p>Type: ${leave.leaveType}</p>${reason ? `<p>Reason: ${reason}</p>` : ''}</div>`;
    await this.sendEmail(to, `[TechLink Assist] Leave ${status}`, html);
  }

  async sendWelcomeEmail(to: string, user: any, tempPassword: string): Promise<void> {
    const html = `<div style="font-family: Arial; padding: 20px;"><h2>Welcome ${user.firstName}</h2><p>Email: ${user.email}</p><p>Password: ${tempPassword}</p></div>`;
    await this.sendEmail(to, '[TechLink Assist] Welcome! Your account is ready', html);
  }
}
