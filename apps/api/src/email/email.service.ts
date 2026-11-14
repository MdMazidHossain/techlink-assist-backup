import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;
  private readonly logger = new Logger(EmailService.name);
  private readonly fromEmail = process.env.SMTP_FROM || 'noreply@itsmpro.com';

  constructor() {
    // Configure transporter
    const isConfigured = process.env.SMTP_HOST && process.env.SMTP_USER;

    if (isConfigured) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_SECURE === 'true',
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      this.logger.log('📧 Email service configured with SMTP');
    } else {
      // Development mode - use Ethereal (fake SMTP for testing)
      this.transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        auth: {
          user: 'ethereal.user@ethereal.email',
          pass: 'ethereal_pass',
        },
      });
      this.logger.warn('📧 SMTP not configured. Emails will be logged only.');
    }
  }

  async sendEmail(to: string, subject: string, html: string): Promise<void> {
    try {
      // Check if SMTP configured
      if (!process.env.SMTP_HOST) {
        this.logger.log(`📧 [DEV MODE] Email to ${to}:`);
        this.logger.log(`   Subject: ${subject}`);
        this.logger.log(`   Body preview: ${html.substring(0, 100)}...`);
        return;
      }

      await this.transporter.sendMail({
        from: `"TechLink Assist" <${this.fromEmail}>`,
        to,
        subject,
        html,
      });
      this.logger.log(`📧 Email sent to ${to}: ${subject}`);
    } catch (err) {
      this.logger.error(`📧 Failed to send email to ${to}: ${err.message}`);
    }
  }

  // ============ EMAIL TEMPLATES ============

  async sendTicketCreatedEmail(to: string, ticket: any): Promise<void> {
    const html = `
      <div style="font-family: Arial; max-width: 600px; margin: 0 auto; background: #f5f5f5; padding: 20px;">
        <div style="background: #1e293b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">🎫 New Ticket Created</h2>
        </div>
        <div style="background: white; padding: 20px; border-radius: 0 0 8px 8px;">
          <p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p>
          <p><strong>Subject:</strong> ${ticket.subject}</p>
          <p><strong>Priority:</strong> ${ticket.priority}</p>
          <p><strong>Target:</strong> ${ticket.target || 'IT'}</p>
          <p><strong>Created by:</strong> ${ticket.createdBy?.email || 'Unknown'}</p>
          <hr />
          <p><strong>Description:</strong></p>
          <p>${ticket.description}</p>
          <br />
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3001'}/company/tickets" style="background: #3b82f6; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">View Ticket</a>
        </div>
      </div>
    `;
    await this.sendEmail(to, `[TechLink Assist] New Ticket: ${ticket.subject}`, html);
  }

  async sendTicketAssignedEmail(to: string, ticket: any): Promise<void> {
    const html = `
      <div style="font-family: Arial; max-width: 600px; margin: 0 auto; background: #f5f5f5; padding: 20px;">
        <div style="background: #1e293b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">📋 Ticket Assigned to You</h2>
        </div>
        <div style="background: white; padding: 20px; border-radius: 0 0 8px 8px;">
          <p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p>
          <p><strong>Subject:</strong> ${ticket.subject}</p>
          <p><strong>Priority:</strong> ${ticket.priority}</p>
          <br />
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3001'}/technician/tickets" style="background: #3b82f6; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">View in Technician Portal</a>
        </div>
      </div>
    `;
    await this.sendEmail(to, `[TechLink Assist] Ticket Assigned: ${ticket.subject}`, html);
  }

  async sendTicketStatusEmail(to: string, ticket: any, status: string): Promise<void> {
    const statusEmoji: any = {
      IN_PROGRESS: '🔄',
      RESOLVED: '✅',
      CLOSED: '🔒',
    };
    const html = `
      <div style="font-family: Arial; max-width: 600px; margin: 0 auto; background: #f5f5f5; padding: 20px;">
        <div style="background: #1e293b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">${statusEmoji[status] || '🔔'} Ticket ${status}</h2>
        </div>
        <div style="background: white; padding: 20px; border-radius: 0 0 8px 8px;">
          <p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p>
          <p><strong>Subject:</strong> ${ticket.subject}</p>
          <p><strong>New Status:</strong> ${status}</p>
          <br />
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3001'}/employee/tickets" style="background: #3b82f6; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">View Ticket</a>
        </div>
      </div>
    `;
    await this.sendEmail(to, `[TechLink Assist] Ticket ${status}: ${ticket.subject}`, html);
  }

  async sendCommentEmail(to: string, ticket: any, comment: any): Promise<void> {
    const html = `
      <div style="font-family: Arial; max-width: 600px; margin: 0 auto; background: #f5f5f5; padding: 20px;">
        <div style="background: #1e293b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">💬 New Comment on Ticket</h2>
        </div>
        <div style="background: white; padding: 20px; border-radius: 0 0 8px 8px;">
          <p><strong>Ticket #:</strong> ${ticket.ticketNumber}</p>
          <p><strong>Subject:</strong> ${ticket.subject}</p>
          <p><strong>From:</strong> ${comment.user?.firstName} ${comment.user?.lastName}</p>
          <hr />
          <p><strong>Message:</strong></p>
          <p style="background: #f5f5f5; padding: 10px; border-radius: 5px;">${comment.message}</p>
          <br />
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3001'}" style="background: #3b82f6; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">View Ticket</a>
        </div>
      </div>
    `;
    await this.sendEmail(to, `[TechLink Assist] New Comment: ${ticket.subject}`, html);
  }

  async sendLeaveStatusEmail(to: string, leave: any, status: string, reason?: string): Promise<void> {
    const statusEmoji = status === 'APPROVED' ? '✅' : '❌';
    const html = `
      <div style="font-family: Arial; max-width: 600px; margin: 0 auto; background: #f5f5f5; padding: 20px;">
        <div style="background: #1e293b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">${statusEmoji} Leave ${status}</h2>
        </div>
        <div style="background: white; padding: 20px; border-radius: 0 0 8px 8px;">
          <p><strong>Leave Type:</strong> ${leave.leaveType}</p>
          <p><strong>Dates:</strong> ${new Date(leave.startDate).toLocaleDateString()} → ${new Date(leave.endDate).toLocaleDateString()}</p>
          <p><strong>Status:</strong> ${status}</p>
          ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
          <br />
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3001'}/employee/leave" style="background: #3b82f6; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">View My Leaves</a>
        </div>
      </div>
    `;
    await this.sendEmail(to, `[TechLink Assist] Leave ${status}`, html);
  }

  async sendWelcomeEmail(to: string, user: any, tempPassword: string): Promise<void> {
    const html = `
      <div style="font-family: Arial; max-width: 600px; margin: 0 auto; background: #f5f5f5; padding: 20px;">
        <div style="background: #1e293b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
          <h2 style="margin: 0;">👋 Welcome to TechLink Assist</h2>
        </div>
        <div style="background: white; padding: 20px; border-radius: 0 0 8px 8px;">
          <p>Hi ${user.firstName},</p>
          <p>Your account has been created. Here are your login details:</p>
          <p><strong>Email:</strong> ${user.email}</p>
          <p><strong>Password:</strong> ${tempPassword}</p>
          <p style="color: red;">⚠️ Please change your password after first login.</p>
          <br />
          <a href="${process.env.FRONTEND_URL || 'http://localhost:3001'}/login" style="background: #3b82f6; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">Login Now</a>
        </div>
      </div>
    `;
    await this.sendEmail(to, '[TechLink Assist] Welcome! Your account is ready', html);
  }
}

