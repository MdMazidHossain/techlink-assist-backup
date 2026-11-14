'use client';
import { useEffect, useState } from 'react';

export function usePermissions() {
  const [permissions, setPermissions] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { setLoading(false); return; }

    fetch('/api/users/me/permissions', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        setPermissions(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  const hasPermission = (key: string): boolean => {
    if (!permissions) return false;
    if (permissions.permissions === 'ALL') return true;
    if (!Array.isArray(permissions.permissions)) return false;
    return permissions.permissions.includes(key);
  };

  const isAdmin = (): boolean => {
    return permissions?.role === 'COMPANY_ADMIN' || permissions?.role === 'SUPER_ADMIN';
  };

  const isTechnician = (): boolean => {
    return permissions?.role === 'TECHNICIAN';
  };

  const isEmployee = (): boolean => {
    return permissions?.role === 'EMPLOYEE';
  };

  return { permissions, loading, hasPermission, isAdmin, isTechnician, isEmployee };
}
