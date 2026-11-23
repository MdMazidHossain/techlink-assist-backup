import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { promises as fs } from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../email/email.service';
import { NotificationsService } from '../notifications/notifications.service';
import { isValidDate, isValidTime } from '../attendance/attendance.utils';

const STATUSES = ['PENDING', 'SHORTLISTED', 'REJECTED', 'INTERVIEWED', 'HIRED'];
const MODES = ['Online', 'Office', 'Phone'];
const CV_DIR = path.join(process.cwd(), 'uploads', 'cv');

const STOP = new Set<string>([
  'and', 'the', 'with', 'for', 'of', 'in', 'to', 'a', 'an', 'or', 'on', 'at', 'as', 'is', 'are', 'be', 'have', 'has',
  'good', 'strong', 'knowledge', 'experience', 'skills', 'skill', 'ability', 'able', 'must', 'should', 'will', 'plus',
  'etc', 'using', 'work', 'working', 'years', 'year', 'minimum', 'least', 'than', 'more', 'excellent', 'basic',
]);

const DEFAULT_SUBJECT = 'Interview Invitation - [Job Title]';
const DEFAULT_BODY =
  'Dear [Name],\n\nThank you for applying for the position of [Job Title] at [Company]. We are pleased to invite you for an interview.\n\n' +
  'Date: [Date]\nTime: [Time]\nMode: [Mode]\nLocation / Link: [Location]\n\nPlease reply to this email to confirm your attendance.\n\nBest regards,\n[Company]';

function esc(v: any): string {
  return String(v === null || v === undefined ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function oneLine(s: string): string {
  return String(s).replace(/[\r\n]+/g, ' ').trim();
}
function fillTpl(tpl: string, vars: Record<string, string>): string {
  return tpl.replace(/\[([A-Za-z ]+)\]/g, (m: string, k: string) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? vars[k] : m,
  );
}
function hasPhrase(text: string, phrase: string): boolean {
  if (!phrase) return false;
  try {
    const re = new RegExp('(?<![\\p{L}\\p{N}])' + escRe(phrase) + '(?![\\p{L}\\p{N}])', 'u');
    return re.test(text);
  } catch (e) {
    return text.includes(phrase);
  }
}
function prettyTime(t: string): string {
  const parts = t.split(':').map(Number);
  const h = parts[0];
  const m = parts[1];
  const ap = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return hh + ':' + String(m).padStart(2, '0') + ' ' + ap;
}
function prettyDate(d: string): string {
  return new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

@Injectable()
export class RecruitmentService {
  private hits = new Map<string, number[]>();

  constructor(
    private prisma: PrismaService,
    private email: EmailService,
    private notifications: NotificationsService,
  ) {}

  // ---------- helpers ----------
  private async offset(tenantId: string): Promise<number> {
    const s = await this.prisma.attendanceSetting.findUnique({ where: { tenantId }, select: { timezoneOffsetMinutes: true } });
    return s ? s.timezoneOffsetMinutes : 360;
  }

  private deadlineFromDate(date: string, offset: number): Date {
    const p = date.split('-').map((n) => parseInt(n, 10));
    return new Date(Date.UTC(p[0], p[1] - 1, p[2], 23, 59, 59) - offset * 60000);
  }

  private toDateStr(d: Date, offset: number): string {
    return new Date(new Date(d).getTime() + offset * 60000).toISOString().slice(0, 10);
  }

  private shape(c: any, offset: number) {
    return {
      id: c.id,
      title: c.title,
      description: c.description,
      requirements: c.requirements,
      salaryRange: c.salaryRange,
      deadline: c.deadline,
      deadlineDate: this.toDateStr(c.deadline, offset),
      isActive: c.isActive,
      isClosed: !c.isActive || new Date(c.deadline).getTime() < Date.now(),
      applicantCount: c._count ? c._count.applicants : 0,
      createdAt: c.createdAt,
    };
  }

  private clean(data: any, offset: number) {
    const title = String(data && data.title ? data.title : '').trim();
    const description = String(data && data.description ? data.description : '').trim();
    const requirements = String(data && data.requirements ? data.requirements : '').trim();
    const salary = String(data && data.salaryRange ? data.salaryRange : '').trim();
    const date = String(data && data.deadline ? data.deadline : '').trim();
    if (!title) throw new BadRequestException('Job title is required');
    if (title.length > 150) throw new BadRequestException('Job title is too long (max 150 characters)');
    if (!description) throw new BadRequestException('Job description is required');
    if (description.length > 10000) throw new BadRequestException('Description is too long (max 10000 characters)');
    if (!requirements) throw new BadRequestException('Requirements are required (they are used for Auto Shortlist)');
    if (requirements.length > 5000) throw new BadRequestException('Requirements are too long (max 5000 characters)');
    if (salary.length > 100) throw new BadRequestException('Salary range is too long (max 100 characters)');
    if (!isValidDate(date)) throw new BadRequestException('Deadline must be a valid date');
    const out: any = {
      title,
      description,
      requirements,
      salaryRange: salary || null,
      deadline: this.deadlineFromDate(date, offset),
    };
    if (data.isActive !== undefined) out.isActive = !!data.isActive;
    return out;
  }

  // ---------- circulars (admin) ----------
  async listCirculars(tenantId: string) {
    const offset = await this.offset(tenantId);
    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { subdomain: true } });
    const rows = await this.prisma.jobCircular.findMany({
      where: { tenantId },
      include: { _count: { select: { applicants: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { subdomain: tenant ? tenant.subdomain : '', circulars: rows.map((r: any) => this.shape(r, offset)) };
  }

  async createCircular(tenantId: string, data: any) {
    const offset = await this.offset(tenantId);
    const clean = this.clean(data, offset);
    if (clean.deadline.getTime() < Date.now()) throw new BadRequestException('Deadline must be today or a later date');
    const row = await this.prisma.jobCircular.create({ data: { tenantId, ...clean }, include: { _count: { select: { applicants: true } } } });
    return this.shape(row, offset);
  }

  async updateCircular(tenantId: string, id: string, data: any) {
    const existing = await this.prisma.jobCircular.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Job circular not found');
    const offset = await this.offset(tenantId);
    const clean = this.clean(data, offset);
    const row = await this.prisma.jobCircular.update({ where: { id }, data: clean, include: { _count: { select: { applicants: true } } } });
    return this.shape(row, offset);
  }

  async deleteCircular(tenantId: string, id: string) {
    const existing = await this.prisma.jobCircular.findFirst({ where: { id, tenantId }, include: { applicants: { select: { cvUrl: true } } } });
    if (!existing) throw new NotFoundException('Job circular not found');
    for (const a of existing.applicants) {
      try { await fs.unlink(path.join(CV_DIR, path.basename(a.cvUrl))); } catch (e) { /* file already gone */ }
    }
    await this.prisma.jobCircular.delete({ where: { id } });
    return { message: 'Job circular and its applicants deleted', deletedApplicants: existing.applicants.length };
  }

  // ---------- applicants (admin) ----------
  async listApplicants(tenantId: string, circularId: string, status?: string, search?: string, minScore?: string) {
    const circ = await this.prisma.jobCircular.findFirst({ where: { id: circularId, tenantId } });
    if (!circ) throw new NotFoundException('Job circular not found');
    const offset = await this.offset(tenantId);
    const where: any = { jobCircularId: circularId };
    if (status && status !== 'ALL') {
      if (STATUSES.indexOf(status) === -1) throw new BadRequestException('Invalid status');
      where.status = status;
    }
    const q = String(search || '').trim();
    if (q) where.OR = [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }];
    const ms = String(minScore === undefined || minScore === null ? '' : minScore).trim();
    if (ms !== '') {
      const n = Number(ms);
      if (!isNaN(n) && n >= 0 && n <= 100) where.matchScore = { gte: n };
    }
    const applicants = await this.prisma.applicant.findMany({ where, orderBy: [{ matchScore: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }] });
    const total = await this.prisma.applicant.count({ where: { jobCircularId: circularId } });
    return { circular: this.shape({ ...circ, _count: { applicants: total } }, offset), applicants };
  }

  async setApplicantStatus(tenantId: string, id: string, status: any) {
    const s = String(status || '');
    if (STATUSES.indexOf(s) === -1) throw new BadRequestException('Invalid status');
    const a = await this.prisma.applicant.findFirst({ where: { id, jobCircular: { tenantId } } });
    if (!a) throw new NotFoundException('Applicant not found');
    return this.prisma.applicant.update({ where: { id }, data: { status: s as any } });
  }

  async getCvFile(tenantId: string, id: string) {
    const a = await this.prisma.applicant.findFirst({ where: { id, jobCircular: { tenantId } } });
    if (!a) throw new NotFoundException('Applicant not found');
    try {
      const buffer = await fs.readFile(path.join(CV_DIR, path.basename(a.cvUrl)));
      const safe = a.name.replace(/[^A-Za-z0-9._-]+/g, '_').slice(0, 60) || 'cv';
      return { buffer, filename: safe + '-CV.pdf' };
    } catch (e) {
      throw new NotFoundException('The CV file is missing on the server');
    }
  }

  // ---------- auto shortlist (keyword matching) ----------
  private async pdfText(buf: Buffer): Promise<string> {
    let pdfParse: any;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      pdfParse = require('pdf-parse/lib/pdf-parse.js');
    } catch (e) {
      throw new BadRequestException('The PDF reader (pdf-parse) is not installed on the server');
    }
    const r = await pdfParse(buf);
    return String(r && r.text ? r.text : '').slice(0, 300000);
  }

  private extractRequirements(text: string): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    String(text || '')
      .split(/[\n\r,;|\u2022\u00B7]+/)
      .forEach((raw) => {
        const s = raw.replace(/^[\s\-*\u2022\u00B7]+/, '').replace(/^\d+[.)]\s+/, '').trim();
        const key = s.toLowerCase();
        if (s.length >= 2 && s.length <= 80 && !seen.has(key)) {
          seen.add(key);
          out.push(s);
        }
      });
    return out.slice(0, 40);
  }

  private sigWords(s: string): string[] {
    return s
      .toLowerCase()
      .split(/[^\p{L}\p{N}+#.]+/u)
      .map((w) => w.replace(/^\.+|\.+$/g, ''))
      .filter((w) => w.length >= 2 && !STOP.has(w) && !/^\d+$/.test(w));
  }

  private maxYears(text: string): number {
    let max = 0;
    const re = /(\d{1,2})\s*\+?\s*(?:years?|yrs?)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const n = parseInt(m[1], 10);
      if (n > max && n <= 50) max = n;
    }
    return max;
  }

  private phraseScore(phrase: string, words: string[], text: string, compact: string): number {
    if (phrase && hasPhrase(text, phrase)) return 1;
    if (phrase.length >= 4 && /[\s.\-_]/.test(phrase)) {
      const c = phrase.replace(/[\s.\-_]/g, '');
      if (c.length >= 4 && compact.includes(c)) return 1;
    }
    if (words.length === 1) return hasPhrase(text, words[0]) ? 1 : 0;
    let found = 0;
    for (const w of words) if (hasPhrase(text, w)) found++;
    const ratio = found / words.length;
    return ratio >= 0.6 ? ratio : 0;
  }

  private itemScore(item: string, text: string, compact: string): number {
    const parts: number[] = [];
    let rest = item;
    const years = item.match(/(\d+)\s*\+?\s*(?:years?|yrs?)/i);
    if (years) {
      rest = item.replace(years[0], ' ');
      parts.push(this.maxYears(text) >= parseInt(years[1], 10) ? 1 : 0);
    }
    const words = this.sigWords(rest);
    if (words.length > 0) {
      const phrase = rest.trim().toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, '');
      parts.push(this.phraseScore(phrase, words, text, compact));
    }
    if (parts.length === 0) return 0;
    return parts.reduce((a, b) => a + b, 0) / parts.length;
  }

  private score(items: string[], rawText: string): number {
    const text = rawText.toLowerCase().replace(/\s+/g, ' ');
    const compact = text.replace(/[\s.\-_]/g, '');
    let total = 0;
    for (const item of items) total += this.itemScore(item, text, compact);
    return Math.max(0, Math.min(100, Math.round((total / items.length) * 100)));
  }

  // Only PENDING applicants are checked, so decisions made by hand are never overwritten.
  async autoShortlist(tenantId: string, circularId: string, thresholdRaw: any) {
    const circ = await this.prisma.jobCircular.findFirst({ where: { id: circularId, tenantId } });
    if (!circ) throw new NotFoundException('Job circular not found');
    const threshold = thresholdRaw === undefined || thresholdRaw === null || thresholdRaw === '' ? 50 : Number(thresholdRaw);
    if (isNaN(threshold) || threshold < 0 || threshold > 100) throw new BadRequestException('Minimum score must be between 0 and 100');
    const items = this.extractRequirements(circ.requirements);
    if (items.length === 0) throw new BadRequestException('This job has no usable requirements to match against');

    const apps = await this.prisma.applicant.findMany({ where: { jobCircularId: circularId, status: 'PENDING' as any }, take: 500 });
    let shortlisted = 0;
    let rejected = 0;
    let unreadable = 0;
    for (const a of apps) {
      let text = '';
      try {
        const buf = await fs.readFile(path.join(CV_DIR, path.basename(a.cvUrl)));
        text = await this.pdfText(buf);
      } catch (e: any) {
        if (e instanceof BadRequestException) throw e;
        text = '';
      }
      if (text.trim().length < 20) { unreadable++; continue; }
      const matchScore = this.score(items, text);
      const status = matchScore >= threshold ? 'SHORTLISTED' : 'REJECTED';
      await this.prisma.applicant.update({ where: { id: a.id }, data: { matchScore, status: status as any } });
      if (status === 'SHORTLISTED') shortlisted++; else rejected++;
    }
    return { checked: apps.length, shortlisted, rejected, unreadable, threshold, keywords: items.length };
  }

  // ---------- interview emails ----------
  async getTemplate(tenantId: string) {
    const t = await this.prisma.interviewEmailTemplate.findUnique({ where: { tenantId } });
    return { subject: t ? t.subject : DEFAULT_SUBJECT, body: t ? t.body : DEFAULT_BODY, saved: !!t };
  }

  async sendInvites(tenantId: string, circularId: string, data: any) {
    if (!process.env.SMTP_HOST) {
      throw new BadRequestException('Email is not set up on the server (SMTP is not configured), so no invitations were sent.');
    }
    const circ = await this.prisma.jobCircular.findFirst({ where: { id: circularId, tenantId } });
    if (!circ) throw new NotFoundException('Job circular not found');

    const ids: string[] = Array.isArray(data.applicantIds) ? data.applicantIds.map((x: any) => String(x)) : [];
    if (ids.length === 0) throw new BadRequestException('Select at least one applicant');
    if (ids.length > 200) throw new BadRequestException('You can send at most 200 invitations at once');

    const date = String(data.date || '');
    const time = String(data.time || '');
    const mode = String(data.mode || '');
    const location = String(data.location || '').trim();
    if (!isValidDate(date)) throw new BadRequestException('Interview date is not valid');
    if (!isValidTime(time)) throw new BadRequestException('Interview time is not valid');
    if (MODES.indexOf(mode) === -1) throw new BadRequestException('Interview mode must be Online, Office or Phone');
    if (!location) throw new BadRequestException('Interview location or link is required');
    if (location.length > 300) throw new BadRequestException('Location is too long (max 300 characters)');

    const subjectTpl = String(data.subject || '').trim() || DEFAULT_SUBJECT;
    const bodyTpl = String(data.body || '').trim() || DEFAULT_BODY;
    if (subjectTpl.length > 200) throw new BadRequestException('Subject is too long (max 200 characters)');
    if (bodyTpl.length > 5000) throw new BadRequestException('Message is too long (max 5000 characters)');

    const tenant = await this.prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true } });
    const company = tenant ? tenant.name : 'Our company';
    const apps = await this.prisma.applicant.findMany({ where: { id: { in: ids }, jobCircularId: circularId } });
    if (apps.length === 0) throw new BadRequestException('No matching applicants found');

    let sent = 0;
    const failed: string[] = [];
    for (const a of apps) {
      const vars: Record<string, string> = {
        'Name': a.name, 'Date': prettyDate(date), 'Time': prettyTime(time), 'Location': location,
        'Mode': mode, 'Job Title': circ.title, 'Company': company,
      };
      const escVars: Record<string, string> = {};
      Object.keys(vars).forEach((k) => { escVars[k] = esc(vars[k]); });
      const subject = oneLine(fillTpl(subjectTpl, vars));
      const html = '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6">' + fillTpl(esc(bodyTpl), escVars).replace(/\r?\n/g, '<br>') + '</div>';
      try {
        const r: any = await this.email.sendEmail(a.email, subject, html);
        if (r === false) throw new Error('send failed');
        await this.prisma.applicant.update({
          where: { id: a.id },
          data: { interviewDate: new Date(date + 'T00:00:00Z'), interviewTime: time, interviewMode: mode, interviewLocation: location },
        });
        sent++;
      } catch (e) {
        failed.push(a.name);
      }
    }

    if (data.saveTemplate) {
      await this.prisma.interviewEmailTemplate.upsert({
        where: { tenantId },
        update: { subject: subjectTpl, body: bodyTpl },
        create: { tenantId, subject: subjectTpl, body: bodyTpl },
      });
    }
    return { sent, failed: failed.length, failedNames: failed };
  }

  // ---------- public (no login) ----------
  private async findPublicJob(subdomain: string, jobId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { subdomain: String(subdomain || '').toLowerCase() },
      select: { id: true, name: true, logoUrl: true, status: true },
    });
    if (!tenant || tenant.status === 'SUSPENDED') throw new NotFoundException('This careers page was not found');
    const job = await this.prisma.jobCircular.findFirst({ where: { id: String(jobId || ''), tenantId: tenant.id } });
    if (!job) throw new NotFoundException('This job was not found');
    return { tenant, job };
  }

  async getPublicJob(subdomain: string, jobId: string) {
    const { tenant, job } = await this.findPublicJob(subdomain, jobId);
    const offset = await this.offset(tenant.id);
    return {
      company: { name: tenant.name, logoUrl: tenant.logoUrl },
      job: {
        id: job.id,
        title: job.title,
        description: job.description,
        requirements: job.requirements,
        salaryRange: job.salaryRange,
        deadlineDate: this.toDateStr(job.deadline, offset),
      },
      closed: !job.isActive || new Date(job.deadline).getTime() < Date.now(),
    };
  }

  private tooMany(ip: string): boolean {
    if (!ip) return false;
    const now = Date.now();
    const list = (this.hits.get(ip) || []).filter((t) => now - t < 3600000);
    if (list.length >= 20) { this.hits.set(ip, list); return true; }
    list.push(now);
    this.hits.set(ip, list);
    if (this.hits.size > 5000) this.hits.clear();
    return false;
  }

  async apply(subdomain: string, jobId: string, data: any, file: any, ip: string) {
    if (this.tooMany(ip)) throw new BadRequestException('Too many applications from this connection. Please try again later.');
    const { tenant, job } = await this.findPublicJob(subdomain, jobId);
    if (!job.isActive || new Date(job.deadline).getTime() < Date.now()) {
      throw new BadRequestException('The deadline for this job has passed. Applications are closed.');
    }

    const name = String(data.name || '').trim();
    const email = String(data.email || '').trim().toLowerCase();
    const phone = String(data.phone || '').trim();
    if (name.length < 2 || name.length > 100) throw new BadRequestException('Please enter your full name');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) throw new BadRequestException('Please enter a valid email address');
    if (!/^[0-9+\-\s()]{6,20}$/.test(phone)) throw new BadRequestException('Please enter a valid phone number');
    if (!file || !file.buffer) throw new BadRequestException('Please attach your CV as a PDF file');
    if (file.buffer.length > 5 * 1024 * 1024) throw new BadRequestException('The CV must be 5 MB or smaller');
    if (file.buffer.slice(0, 1024).toString('latin1').indexOf('%PDF-') === -1) throw new BadRequestException('The CV must be a PDF file');

    const dup = await this.prisma.applicant.findUnique({ where: { jobCircularId_email: { jobCircularId: job.id, email } } });
    if (dup) throw new BadRequestException('You have already applied for this job with this email address');

    await fs.mkdir(CV_DIR, { recursive: true });
    const fileName = randomUUID() + '.pdf';
    await fs.writeFile(path.join(CV_DIR, fileName), file.buffer);

    let applicant: any;
    try {
      applicant = await this.prisma.applicant.create({ data: { jobCircularId: job.id, name, email, phone, cvUrl: fileName } });
    } catch (e: any) {
      try { await fs.unlink(path.join(CV_DIR, fileName)); } catch (x) { /* ignore */ }
      if (e && e.code === 'P2002') throw new BadRequestException('You have already applied for this job with this email address');
      throw e;
    }

    // Confirmation email to the applicant (does not block the application if email fails)
    if (process.env.SMTP_HOST) {
      try {
        const html =
          '<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6"><p>Dear ' + esc(name) + ',</p>' +
          '<p>Thank you for applying for <b>' + esc(job.title) + '</b> at ' + esc(tenant.name) + '. We have received your application and will contact you if you are shortlisted.</p>' +
          '<p>Best regards,<br>' + esc(tenant.name) + '</p></div>';
        await this.email.sendEmail(email, oneLine('Application received - ' + job.title), html);
      } catch (e) {
        console.error('Applicant confirmation email failed:', e);
      }
    }

    // Tell the company admins
    try {
      const admins = await this.prisma.user.findMany({ where: { tenantId: tenant.id, role: 'COMPANY_ADMIN', status: 'ACTIVE' }, select: { id: true } });
      for (const adm of admins) {
        await this.notifications.create(tenant.id, adm.id, {
          type: 'SYSTEM',
          title: 'New job application',
          message: name + ' applied for ' + job.title,
          link: '/company/recruitment/' + job.id,
        });
      }
    } catch (e) {
      console.error('Application notification failed:', e);
    }

    return { message: 'Application submitted', id: applicant.id };
  }
}