import { apiRequest } from './api';

// Super Admin -> logs in as the Company Admin of a company.
// The Super Admin token is kept aside so "Return to Super Admin" can restore it.
export async function startImpersonation(tenantId: string): Promise<void> {
  const current = localStorage.getItem('token');
  const role = localStorage.getItem('userRole');
  if (!current || role !== 'SUPER_ADMIN') throw new Error('Only a Super Admin can do this');

  const d = await apiRequest('/superadmin/tenants/' + tenantId + '/impersonate', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  if (!d || !d.accessToken) throw new Error('No access token received');

  localStorage.setItem('superAdminToken', current);
  localStorage.setItem('superAdminEmail', localStorage.getItem('userEmail') || '');
  localStorage.setItem('impersonating', d.tenant && d.tenant.name ? d.tenant.name : 'Company');

  localStorage.setItem('token', d.accessToken);
  localStorage.setItem('userRole', d.user.role);
  localStorage.setItem('userEmail', d.user.email);

  window.location.href = '/company';
}