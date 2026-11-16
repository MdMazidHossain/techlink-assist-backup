// eslint-disable-next-line @typescript-eslint/no-require-imports
const PDFDocument = require('pdfkit');

const money = (n: any): string => Number(n || 0).toFixed(2);

// The built-in PDF font supports Latin letters only; other characters are shown as "?"
const safe = (s: any): string =>
  String(s === null || s === undefined ? '' : s).replace(/[^\u0020-\u00FF]/g, '?');

const ALLOWANCE_LABELS: Record<string, string> = {
  houseRent: 'House Rent',
  medical: 'Medical Allowance',
  transport: 'Transport Allowance',
  other: 'Other Allowance',
};

export function buildPayslipPdf(slip: any, companyName: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = 50;
    const right = 545;

    const row = (label: string, value: string, bold: boolean = false) => {
      const y = doc.y;
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(11).fillColor('#0f172a');
      doc.text(label, left, y, { width: 340 });
      doc.text(value, 400, y, { width: right - 400, align: 'right' });
      doc.moveDown(0.4);
    };

    const section = (title: string) => {
      doc.moveDown(0.8);
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#1e293b').text(title, left, doc.y);
      const y = doc.y + 2;
      doc.moveTo(left, y).lineTo(right, y).strokeColor('#94a3b8').stroke();
      doc.moveDown(0.6);
    };

    const allowances: any = slip.allowances && typeof slip.allowances === 'object' ? slip.allowances : {};
    const monthLabel = new Date(slip.month + '-01T00:00:00Z').toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const effectiveAbsent = (slip.absentDays || 0) + (slip.unpaidLeaveDays || 0) + (slip.lateAbsentDays || 0);
    const gross = Number(slip.baseSalary || 0) + Number(slip.totalAllowances || 0) + Number(slip.overtimePay || 0) + Number(slip.bonus || 0);

    // Header
    doc.rect(0, 0, 595, 90).fill('#1e293b');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(20).text(safe(companyName), left, 30, { width: 495 });
    doc.font('Helvetica').fontSize(12).text('Salary Slip - ' + monthLabel, left, 58, { width: 495 });
    doc.y = 110;

    // Employee info
    row('Employee', safe(slip.userName), true);
    row('Email', safe(slip.userEmail));
    row('Designation', safe(slip.designation || '-'));
    row('Working days', String(slip.totalWorkingDays || 0));

    section('Earnings');
    row('Base Salary', money(slip.baseSalary));
    Object.keys(allowances).forEach((k) => {
      if (Number(allowances[k]) > 0) row(ALLOWANCE_LABELS[k] || safe(k), money(allowances[k]));
    });
    if (Number(slip.overtimeHours || 0) > 0) {
      row('Overtime (' + slip.overtimeHours + ' hrs x ' + money(slip.overtimeRate) + ')', money(slip.overtimePay));
    }
    row('Bonus', money(slip.bonus));
    row('Gross', money(gross), true);

    section('Deductions');
    const lateDed = Number(slip.lateDeduction || 0);
    const halfDed = Number(slip.halfDayDeduction || 0);
    const otherDed = Number(slip.otherDeduction || 0);
    const absenceDed = Math.max(0, Number(slip.deduction || 0) - lateDed - halfDed - otherDed);
    row('Absence / unpaid leave deduction (' + effectiveAbsent + ' day(s))', money(absenceDed));
    if (lateDed > 0) row('Late deduction', money(lateDed));
    if (halfDed > 0) row('Half-day deduction (' + (slip.halfDays || 0) + ' half day(s))', money(halfDed));
    if (otherDed > 0) row('Other deduction', money(otherDed));
    row('Total deduction', money(slip.deduction), true);

    section('Attendance summary');
    row('Present', String(slip.presentDays || 0));
    row('Late', String(slip.lateDays || 0));
    row('Paid leave', String(slip.leaveDays || 0));
    row('Unpaid leave', String(slip.unpaidLeaveDays || 0));
    row('Absent', String(slip.absentDays || 0));
    row('Late counted as absent', String(slip.lateAbsentDays || 0));
    row('Half days', String(slip.halfDays || 0));

    doc.moveDown(0.8);
    const boxY = doc.y;
    doc.rect(left, boxY, right - left, 32).fill('#ecfdf5');
    doc.fillColor('#065f46').font('Helvetica-Bold').fontSize(14);
    doc.text('Net Pay', left + 10, boxY + 9, { width: 300 });
    doc.text(money(slip.netPay), 400, boxY + 9, { width: right - 400 - 10, align: 'right' });

    doc.fillColor('#64748b').font('Helvetica').fontSize(9);
    doc.text('This is a system generated salary slip.', left, boxY + 50, { width: 495 });

    doc.end();
  });
}