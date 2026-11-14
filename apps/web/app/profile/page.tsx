'use client';
import { useEffect } from 'react';

const ROUTES: Record<string, string> = {
  COMPANY_ADMIN: '/company/settings?tab=profile',
  SUPER_ADMIN: '/superadmin/settings?tab=profile',
  EMPLOYEE: '/employee/profile',
  TECHNICIAN: '/technician/profile',
};

export default function ProfileRedirect() {
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.replace('/login'); return; }
    const role = localStorage.getItem('userRole') || '';
    window.location.replace(ROUTES[role] || '/login');
  }, []);
  return <div className="min-h-screen bg-slate-900 text-slate-400 p-8">Loading...</div>;
}