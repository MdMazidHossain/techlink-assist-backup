'use client';
import PayrollManager from '../../../components/PayrollManager';
import PayslipEditor from '../../../components/PayslipEditor';

export default function CompanyPayrollPage() {
  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold">Payroll</h2>
        <p className="text-slate-400 text-sm mt-1">Set salaries, generate salary slips and email them to employees</p>
      </div>
      <PayrollManager />
      <PayslipEditor />
    </div>
  );
}