'use client';
import AttendanceReport from '../../../components/AttendanceReport';

export default function EmployeeAttendanceReportsPage() {
  return (
    <div className="p-4 md:p-8">
      <h2 className="text-2xl md:text-3xl font-bold text-white mb-6">📊 Attendance Reports</h2>
      <AttendanceReport />
    </div>
  );
}