'use client';
import { useEffect } from 'react';

export default function BillingRedirect() {
  useEffect(() => {
    window.location.replace('/company/settings?tab=billing');
  }, []);
  return <div className="p-8 text-slate-400">Loading...</div>;
}