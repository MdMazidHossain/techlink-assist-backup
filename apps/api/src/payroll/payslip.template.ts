const esc = (s: any): string =>
  String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const money = (n: any): string => Number(n || 0).toFixed(2);

const ALLOWANCE_LABELS: Record<string, string> = {
  houseRent: 'House Rent',
  medical: 'Medical Allowance',
  transport: 'Transport Allowance',
  other: 'Other Allowance',
};

export function buildPayslipHtml(slip: any, companyName: string, withPrintButton: boolean): string {
  const allowances: any = slip.allowances && typeof slip.allowances === 'object' ? slip.allowances : {};
  const allowanceRows = Object.keys(allowances)
    .filter((k) => Number(allowances[k]) > 0)
    .map((k) => `<tr><td>${esc(ALLOWANCE_LABELS[k] || k)}</td><td class="r">${money(allowances[k])}</td></tr>`)
    .join('');

  const overtimeRow = Number(slip.overtimeHours || 0) > 0
    ? `<tr><td>Overtime (${esc(slip.overtimeHours)} hrs x ${money(slip.overtimeRate)})</td><td class="r">${money(slip.overtimePay)}</td></tr>`
    : '';

  const effectiveAbsent = (slip.absentDays || 0) + (slip.unpaidLeaveDays || 0) + (slip.lateAbsentDays || 0);
  const monthLabel = new Date(slip.month + '-01T00:00:00Z').toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const gross = Number(slip.baseSalary || 0) + Number(slip.totalAllowances || 0) + Number(slip.overtimePay || 0) + Number(slip.bonus || 0);
  const lateDed = Number(slip.lateDeduction || 0);
  const halfDed = Number(slip.halfDayDeduction || 0);
  const otherDed = Number(slip.otherDeduction || 0);
  const absenceDed = Math.max(0, Number(slip.deduction || 0) - lateDed - halfDed - otherDed);

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Salary Slip - ${esc(slip.userName)} - ${esc(slip.month)}</title>
<style>
  body { font-family: Arial, Helvetica, sans-serif; background: #f1f5f9; margin: 0; padding: 24px; color: #0f172a; }
  .slip { max-width: 720px; margin: 0 auto; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; }
  .head { background: #1e293b; color: #ffffff; padding: 20px 24px; }
  .head h1 { margin: 0; font-size: 20px; }
  .head p { margin: 4px 0 0; font-size: 13px; color: #cbd5e1; }
  .body { padding: 20px 24px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
  td, th { padding: 8px 6px; font-size: 14px; border-bottom: 1px solid #e2e8f0; text-align: left; }
  th { background: #f1f5f9; }
  .r { text-align: right; }
  .info td { border: none; padding: 3px 6px; }
  .total td { font-weight: bold; font-size: 16px; background: #ecfdf5; border-top: 2px solid #10b981; }
  .note { font-size: 12px; color: #64748b; margin-top: 8px; }
  .noprint { text-align: center; margin-bottom: 16px; }
  .noprint button { padding: 10px 20px; background: #2563eb; color: #fff; border: none; border-radius: 6px; font-size: 14px; cursor: pointer; }
  @media print { body { background: #ffffff; padding: 0; } .noprint { display: none; } .slip { border: none; } }
</style>
</head>
<body>
${withPrintButton ? '<div class="noprint"><button onclick="window.print()">Print / Save as PDF</button></div>' : ''}
<div class="slip">
  <div class="head">
    <h1>${esc(companyName)}</h1>
    <p>Salary Slip &mdash; ${esc(monthLabel)}</p>
  </div>
  <div class="body">
    <table class="info">
      <tr><td><strong>Employee</strong></td><td>${esc(slip.userName)}</td><td><strong>Designation</strong></td><td>${esc(slip.designation || '-')}</td></tr>
      <tr><td><strong>Email</strong></td><td>${esc(slip.userEmail)}</td><td><strong>Working days</strong></td><td>${esc(slip.totalWorkingDays)}</td></tr>
    </table>

    <table>
      <tr><th>Earnings</th><th class="r">Amount</th></tr>
      <tr><td>Base Salary</td><td class="r">${money(slip.baseSalary)}</td></tr>
      ${allowanceRows}
      ${overtimeRow}
      <tr><td>Bonus</td><td class="r">${money(slip.bonus)}</td></tr>
      <tr><td><strong>Gross</strong></td><td class="r"><strong>${money(gross)}</strong></td></tr>
    </table>

    <table>
      <tr><th>Deductions</th><th class="r">Amount</th></tr>
      <tr><td>Absence / unpaid leave deduction (${esc(effectiveAbsent)} day(s))</td><td class="r">${money(absenceDed)}</td></tr>
      ${lateDed > 0 ? `<tr><td>Late deduction</td><td class="r">${money(lateDed)}</td></tr>` : ''}
      ${halfDed > 0 ? `<tr><td>Half-day deduction (${esc(slip.halfDays || 0)} half day(s))</td><td class="r">${money(halfDed)}</td></tr>` : ''}
      ${otherDed > 0 ? `<tr><td>Other deduction</td><td class="r">${money(otherDed)}</td></tr>` : ''}
      <tr><td><strong>Total deduction</strong></td><td class="r"><strong>${money(slip.deduction)}</strong></td></tr>
    </table>

    <table>
      <tr><th>Attendance summary</th><th class="r">Days</th></tr>
      <tr><td>Present</td><td class="r">${esc(slip.presentDays)}</td></tr>
      <tr><td>Late</td><td class="r">${esc(slip.lateDays)}</td></tr>
      <tr><td>Paid leave</td><td class="r">${esc(slip.leaveDays)}</td></tr>
      <tr><td>Unpaid leave</td><td class="r">${esc(slip.unpaidLeaveDays)}</td></tr>
      <tr><td>Absent</td><td class="r">${esc(slip.absentDays)}</td></tr>
      <tr><td>Late counted as absent</td><td class="r">${esc(slip.lateAbsentDays)}</td></tr>
      <tr><td>Half days</td><td class="r">${esc(slip.halfDays || 0)}</td></tr>
    </table>

    <table>
      <tr class="total"><td>Net Pay</td><td class="r">${money(slip.netPay)}</td></tr>
    </table>
    <p class="note">This is a system generated salary slip.</p>
  </div>
</div>
</body>
</html>`;
}