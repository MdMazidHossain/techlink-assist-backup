import { toLocal } from './attendance.utils';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require('pdfkit');

export interface ReportTable {
  title: string;
  subtitle: string;
  headers: string[];
  widths: number[];
  rows: (string | number)[][];
}

const STATUS_LABELS: Record<string, string> = {
  PRESENT: 'Present',
  LATE: 'Late',
  ON_LEAVE: 'On Leave',
  UNPAID_LEAVE: 'Unpaid Leave',
  ABSENT: 'Absent',
  HOLIDAY: 'Holiday',
  WEEKLY_OFF: 'Weekly Off',
  PENDING: 'Pending',
  EXEMPT: 'Exempt',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function fmtClock(value: any, offsetMinutes: number): string {
  if (!value) return '';
  const d = new Date(value);
  if (isNaN(d.getTime())) return '';
  const l = toLocal(offsetMinutes, d);
  return pad2(l.getUTCHours()) + ':' + pad2(l.getUTCMinutes());
}

function fmtMinutes(min: any): string {
  const n = Number(min) || 0;
  if (n <= 0) return '';
  return Math.floor(n / 60) + 'h ' + (n % 60) + 'm';
}

// ---------- Table builders ----------
export function buildDailyTable(data: any, offsetMinutes: number): ReportTable {
  const c = data.counts || {};
  return {
    title: 'Daily Attendance Report - ' + data.date,
    subtitle:
      'Present: ' + (c.present || 0) +
      '   Late: ' + (c.late || 0) +
      '   Absent: ' + (c.absent || 0) +
      '   On Leave: ' + (c.onLeave || 0) +
      '   Off/Holiday: ' + (c.offOrHoliday || 0),
    headers: ['Employee', 'Department', 'Designation', 'Shift', 'Status', 'Clock In', 'Clock Out', 'Late (min)', 'Worked', 'Note'],
    widths: [120, 90, 90, 70, 70, 55, 55, 45, 55, 112],
    rows: (data.rows || []).map((r: any) => [
      r.name,
      r.department || '',
      r.designation || '',
      r.shiftName || '',
      STATUS_LABELS[r.status] || r.status,
      fmtClock(r.clockIn, offsetMinutes),
      fmtClock(r.clockOut, offsetMinutes),
      r.lateMinutes > 0 ? r.lateMinutes : '',
      fmtMinutes(r.workedMinutes),
      (r.edited ? '[Edited] ' : '') + (r.note || ''),
    ]),
  };
}

export function buildMonthlyTable(data: any): ReportTable {
  return {
    title: 'Monthly Attendance Report - ' + data.month,
    subtitle:
      'Default working days: ' + data.totalWorkingDays +
      '   Holidays: ' + (data.holidays ? data.holidays.length : 0),
    headers: ['Employee', 'Department', 'Designation', 'Shift', 'Work Days', 'Present', 'Late', 'On Leave', 'Unpaid', 'Absent', 'Weekly Off'],
    widths: [140, 100, 100, 80, 50, 45, 40, 45, 40, 40, 50],
    rows: (data.users || []).map((u: any) => [
      u.name + (u.exemptFromAttendance ? ' (Exempt)' : ''),
      u.department || '',
      u.designation || '',
      u.shiftName || '',
      u.totalWorkingDays,
      u.summary.present,
      u.summary.late,
      u.summary.onLeave,
      u.summary.unpaidLeave,
      u.summary.absent,
      u.summary.weeklyOff,
    ]),
  };
}

// ---------- CSV ----------
function csvCell(v: any): string {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // Excel formula injection protection
  if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export function buildCsv(t: ReportTable): string {
  const lines = [t.headers, ...t.rows].map((r) => r.map(csvCell).join(','));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

// ---------- PDF ----------
function clip(s: string, width: number): string {
  const max = Math.max(3, Math.floor((width - 8) / 4.3));
  return s.length > max ? s.slice(0, max - 3) + '...' : s;
}

export function buildPdf(t: ReportTable): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 40 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const ROW_H = 18;
    const X0 = 40;
    const total = t.widths.reduce((a, b) => a + b, 0);
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

    doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a').text(t.title, X0, 40, { lineBreak: false });
    doc.font('Helvetica').fontSize(9).fillColor('#475569').text(t.subtitle, X0, 62, { lineBreak: false });
    doc.font('Helvetica').fontSize(8).fillColor('#94a3b8').text('Generated: ' + stamp, X0, 74, { lineBreak: false });

    let y = 92;

    const drawHead = () => {
      doc.rect(X0, y, total, ROW_H).fill('#1e293b');
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff');
      let x = X0;
      t.headers.forEach((h, i) => {
        doc.text(clip(h, t.widths[i]), x + 4, y + 5, { lineBreak: false });
        x += t.widths[i];
      });
      y += ROW_H;
    };

    drawHead();

    if (t.rows.length === 0) {
      doc.font('Helvetica').fontSize(9).fillColor('#475569').text('No data found.', X0 + 4, y + 6, { lineBreak: false });
    }

    t.rows.forEach((row, idx) => {
      if (y + ROW_H > doc.page.height - 40) {
        doc.addPage();
        y = 40;
        drawHead();
      }
      if (idx % 2 === 0) doc.rect(X0, y, total, ROW_H).fill('#f1f5f9');
      doc.font('Helvetica').fontSize(8).fillColor('#0f172a');
      let x = X0;
      row.forEach((cell, i) => {
        const text = cell === null || cell === undefined ? '' : String(cell);
        doc.text(clip(text, t.widths[i]), x + 4, y + 5, { lineBreak: false });
        x += t.widths[i];
      });
      y += ROW_H;
    });

    doc.end();
  });
}