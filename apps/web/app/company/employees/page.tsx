'use client';
import { useEffect, useRef, useState } from 'react';
import PermissionsEditor from '../../../components/PermissionsEditor';
import ImportEmployeesModal from '../../../components/ImportEmployeesModal';

const ROLES = [
  { value: 'EMPLOYEE', label: 'Employee' },
  { value: 'TECHNICIAN', label: 'Technician' },
  { value: 'COMPANY_ADMIN', label: 'Company Admin' },
];

const DEFAULT_PERMISSIONS = [
  'create_ticket', 'view_own_tickets', 'view_own_assets', 'use_troubleshooting', 'request_service',
  'view_kb', 'request_leave', 'view_inventory', 'view_organization', 'contact_support', 'VIEW_PAYSLIP',
];

const INPUT = 'w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg';
const NO_DEPT = 'No Department';

// ISP job profiles: choosing one narrows the permission list to that kind of work
const PROFILES: { value: string; label: string; keys: string[] | null }[] = [
  { value: 'ALL', label: 'All permissions (no filter)', keys: null },
  {
    value: 'NOC_ENGINEER',
    label: 'NOC Engineer (Monitoring)',
    keys: ['mikrotik_view', 'olt_view', 'noc_dashboard_view', 'view_devices', 'use_troubleshooting'],
  },
  {
    value: 'FIELD_TECHNICIAN',
    label: 'Field Technician (Field Work)',
    keys: ['technician_dashboard_view', 'customer_view', 'create_ticket', 'view_own_tickets', 'view_all_tickets', 'view_own_assets', 'view_inventory', 'use_troubleshooting'],
  },
  {
    value: 'BILL_MANAGER',
    label: 'Bill Manager (Billing)',
    keys: ['billing_view', 'billing_manage', 'customer_view', 'view_reports', 'export_reports'],
  },
];

const EMPTY_FORM = {
  firstName: '', lastName: '', email: '', password: '', role: 'EMPLOYEE',
  departmentId: '', designationId: '', branchId: '', managerId: '',
  employeeId: '', supervisorId: '',
  exemptFromAttendance: false,
};

function errText(body: any, fallback: string) {
  if (!body) return fallback;
  if (Array.isArray(body.message)) return body.message.join(', ');
  return body.message || fallback;
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [designations, setDesignations] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [supervisors, setSupervisors] = useState<any[]>([]);
  const [allPermissions, setAllPermissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [formData, setFormData] = useState({ ...EMPTY_FORM });
  const [permissions, setPermissions] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [saving, setSaving] = useState(false);
  const [quickCreate, setQuickCreate] = useState<'designation' | 'branch' | null>(null);
  const [quickName, setQuickName] = useState('');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const [showImport, setShowImport] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState('ALL');

  const getToken = () => localStorage.getItem('token');

  const loadUsers = async (s: string, d: string) => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    const qs = new URLSearchParams();
    if (s.trim()) qs.set('search', s.trim());
    if (d) qs.set('department', d);
    const q = qs.toString();
    try {
      const res = await fetch('/api/users' + (q ? '?' + q : ''), { headers: { Authorization: `Bearer ${token}` } });
      const json = await res.json();
      setEmployees(Array.isArray(json) ? json : []);
    } catch (err) {
      console.error(err);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const loadOthers = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [dRes, desRes, bRes, pRes, sRes] = await Promise.all([
        fetch('/api/organization/departments', { headers }).then((r) => r.json()),
        fetch('/api/organization/designations', { headers }).then((r) => r.json()),
        fetch('/api/organization/branches', { headers }).then((r) => r.json()),
        fetch('/api/users/permissions-list', { headers }).then((r) => r.json()),
        fetch('/api/supervisors', { headers }).then((r) => r.json()),
      ]);
      setDepartments(Array.isArray(dRes) ? dRes : []);
      setDesignations(Array.isArray(desRes) ? desRes : []);
      setBranches(Array.isArray(bRes) ? bRes : []);
      setAllPermissions(Array.isArray(pRes) ? pRes : []);
      setSupervisors(Array.isArray(sRes) ? sRes : []);
    } catch (err) {
      console.error(err);
    }
  };

  const refreshUsers = () => loadUsers(search, deptFilter);

  useEffect(() => { loadOthers(); }, []);

  useEffect(() => {
    fetch('/api/users/me/permissions', { headers: { Authorization: `Bearer ${getToken()}` } })
      .then((r) => r.json())
      .then((me) => setIsAdmin(me?.role === 'COMPANY_ADMIN' || me?.role === 'SUPER_ADMIN'))
      .catch(() => setIsAdmin(false));
  }, []);

  useEffect(() => {
    const t = setTimeout(() => { loadUsers(search, deptFilter); }, 300);
    return () => clearTimeout(t);
  }, [search, deptFilter]);

  const scrollToForm = () => {
    setTimeout(() => { if (formRef.current) formRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  };

  const openCreate = () => {
    setEditingUser(null);
    setFormData({ ...EMPTY_FORM });
    setPermissions(allPermissions.length > 0 ? DEFAULT_PERMISSIONS.filter((k) => allPermissions.some((p: any) => p.key === k)) : [...DEFAULT_PERMISSIONS]);
    setProfile('ALL');
    setShowForm(true);
    setErrorMsg(''); setSuccessMsg('');
    scrollToForm();
  };

  const openEdit = (user: any) => {
    setEditingUser(user);
    setFormData({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      password: '',
      role: user.role,
      departmentId: user.departmentId || '',
      designationId: user.designationId || '',
      branchId: user.branchId || '',
      managerId: user.managerId || '',
      employeeId: user.employeeId || '',
      supervisorId: user.supervisorId || '',
      exemptFromAttendance: !!user.exemptFromAttendance,
    });
    setPermissions(Array.isArray(user.permissions) ? user.permissions : []);
    setProfile('ALL');
    setShowForm(true);
    setErrorMsg(''); setSuccessMsg('');
    scrollToForm();
  };

  const handleQuickCreate = async () => {
    if (!quickName.trim() || !quickCreate) return;
    const token = getToken();
    const endpoint = quickCreate === 'designation' ? 'designations' : 'branches';

    try {
      const res = await fetch(`/api/organization/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ name: quickName }),
      });

      if (res.ok) {
        setQuickName('');
        setQuickCreate(null);
        await loadOthers();
        setSuccessMsg(`${quickCreate} created!`);
      }
    } catch (err) {
      setErrorMsg('Failed to create');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(''); setSuccessMsg('');
    const token = getToken();

    if (!editingUser && (!formData.email || !formData.email.includes('@'))) {
      setErrorMsg('Please enter a valid email');
      return;
    }

    const url = editingUser ? `/api/users/${editingUser.id}` : '/api/users';
    const method = editingUser ? 'PATCH' : 'POST';

    const body: any = {
      firstName: formData.firstName,
      lastName: formData.lastName,
      role: formData.role,
      permissions: formData.role === 'COMPANY_ADMIN' ? [] : permissions,
      departmentId: formData.departmentId || null,
      designationId: formData.designationId || null,
      branchId: formData.branchId || null,
      managerId: formData.managerId || null,
      employeeId: formData.employeeId.trim() || null,
      supervisorId: formData.supervisorId || null,
      exemptFromAttendance: formData.exemptFromAttendance,
    };

    if (!editingUser) {
      body.email = formData.email.trim();
      body.password = formData.password;
    }
    if (formData.password) body.password = formData.password;

    setSaving(true);
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        setSuccessMsg(editingUser ? 'Employee updated!' : 'Employee created!');
        setShowForm(false);
        refreshUsers();
      } else {
        let err: any = null;
        try { err = await res.json(); } catch (ex) { err = null; }
        setErrorMsg(errText(err, 'Failed'));
      }
    } catch (ex) {
      setErrorMsg('Could not reach the server');
    } finally {
      setSaving(false);
    }
  };

  const deleteUser = async (id: string) => {
    if (!confirm('Delete this employee?')) return;
    setErrorMsg(''); setSuccessMsg('');
    const token = getToken();
    try {
      const res = await fetch(`/api/users/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        let err: any = null;
        try { err = await res.json(); } catch (ex) { err = null; }
        setErrorMsg(errText(err, 'Failed to delete'));
      } else {
        setSuccessMsg('Employee deleted');
      }
    } catch (ex) {
      setErrorMsg('Could not reach the server');
    }
    refreshUsers();
  };

  const getRoleBadge = (role: string) => {
    if (role === 'TECHNICIAN') return 'bg-purple-500/20 text-purple-400';
    if (role === 'COMPANY_ADMIN') return 'bg-orange-500/20 text-orange-400';
    return 'bg-blue-500/20 text-blue-400';
  };

  const getStatusBadge = (s: string) => {
    if (s === 'ACTIVE') return 'bg-green-500/20 text-green-400';
    if (s === 'SUSPENDED') return 'bg-red-500/20 text-red-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  const validKeys = allPermissions.map((p: any) => p.key);
  const permCount = (emp: any) =>
    Array.isArray(emp.permissions) ? emp.permissions.filter((k: string) => validKeys.includes(k)).length : 0;

  // group by department name; "No Department" goes last
  const groups = (() => {
    const map = new Map<string, any[]>();
    employees.forEach((e: any) => {
      const key = e.department && e.department.name ? e.department.name : NO_DEPT;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(e);
    });
    const names = Array.from(map.keys()).sort((a, b) => {
      if (a === NO_DEPT) return 1;
      if (b === NO_DEPT) return -1;
      return a.localeCompare(b);
    });
    return names.map((name) => ({ name, list: map.get(name) || [] }));
  })();

  const filtering = !!(search.trim() || deptFilter);

  // ISP companies get extra permission categories (names start with "ISP")
  const isIsp = allPermissions.some((p: any) => String(p.category).indexOf('ISP') === 0);
  const profileDef = PROFILES.find((x) => x.value === profile);
  const profileKeys: string[] | null = profileDef && profileDef.keys ? profileDef.keys : null;
  const shownPermissions = profileKeys ? allPermissions.filter((p: any) => profileKeys.indexOf(p.key) !== -1) : allPermissions;
  const applyProfile = (v: string) => {
    setProfile(v);
    const d = PROFILES.find((x) => x.value === v);
    if (d && d.keys) setPermissions(d.keys.filter((k) => validKeys.indexOf(k) !== -1));
  };

  const renderRow = (emp: any) => {
    const count = permCount(emp);
    const pct = allPermissions.length > 0 ? Math.round((count / allPermissions.length) * 100) : 0;
    return (
      <tr key={emp.id} className="border-t border-slate-700">
        <td className="px-4 py-4 text-sm text-slate-300">{emp.employeeId || '-'}</td>
        <td className="px-4 py-4">
          {emp.firstName} {emp.lastName}
          {emp.exemptFromAttendance && <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-green-500/20 text-green-400">Exempt</span>}
        </td>
        <td className="px-4 py-4 text-slate-300 text-sm">{emp.email}</td>
        <td className="px-4 py-4"><span className={`px-2 py-1 rounded text-xs font-semibold ${getRoleBadge(emp.role)}`}>{emp.role}</span></td>
        <td className="px-4 py-4 text-sm">{emp.designation?.name || '-'}</td>
        <td className="px-4 py-4 text-sm">{emp.supervisor ? emp.supervisor.name : '-'}</td>
        <td className="px-4 py-4">
          {emp.role === 'COMPANY_ADMIN' ? (
            <span className="px-2 py-1 rounded text-xs font-semibold bg-orange-500/20 text-orange-400">Full</span>
          ) : (
            <div className="w-28">
              <p className="text-xs text-slate-400 mb-1">{count}/{allPermissions.length}</p>
              <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500" style={{ width: pct + '%' }} />
              </div>
            </div>
          )}
        </td>
        <td className="px-4 py-4"><span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusBadge(emp.status)}`}>{emp.status}</span></td>
        <td className="px-4 py-4">
          <div className="flex gap-2">
            <button onClick={() => openEdit(emp)} className="px-2 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold">Edit</button>
            <button onClick={() => deleteUser(emp.id)} className="px-2 py-1 bg-red-600 hover:bg-red-500 rounded text-xs font-semibold">Delete</button>
          </div>
        </td>
      </tr>
    );
  };

  const renderCard = (emp: any) => {
    const count = permCount(emp);
    return (
      <div key={emp.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
        <div className="flex justify-between items-start gap-3 mb-2">
          <div className="min-w-0">
            <p className="font-semibold break-words">{emp.firstName} {emp.lastName}</p>
            <p className="text-xs text-slate-400 break-all">{emp.email}</p>
            {emp.employeeId && <p className="text-xs text-slate-500 mt-1">ID: {emp.employeeId}</p>}
          </div>
          <span className={`px-2 py-1 rounded text-xs font-semibold whitespace-nowrap ${getStatusBadge(emp.status)}`}>{emp.status}</span>
        </div>
        <div className="flex flex-wrap gap-2 mb-3 text-xs">
          <span className={`px-2 py-1 rounded font-semibold ${getRoleBadge(emp.role)}`}>{emp.role}</span>
          {emp.exemptFromAttendance && <span className="px-2 py-1 rounded font-semibold bg-green-500/20 text-green-400">Exempt</span>}
          {emp.designation?.name && <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">{emp.designation.name}</span>}
          {emp.supervisor && <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">Supervisor: {emp.supervisor.name}</span>}
          <span className="px-2 py-1 rounded bg-slate-700 text-slate-300">{emp.role === 'COMPANY_ADMIN' ? 'Full access' : count + '/' + allPermissions.length + ' permissions'}</span>
        </div>
        <div className="flex gap-2">
          <button onClick={() => openEdit(emp)} className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-500 rounded text-sm font-semibold">Edit</button>
          <button onClick={() => deleteUser(emp.id)} className="flex-1 px-3 py-2 bg-red-600 hover:bg-red-500 rounded text-sm font-semibold">Delete</button>
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">Employees</h2>
          <p className="text-slate-400 text-sm mt-1">Manage team members and their access</p>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {isAdmin && (
            <button onClick={() => setShowImport(true)} className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg font-semibold text-sm">+ Import Employees</button>
          )}
          <button onClick={openCreate} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm">+ Add Employee</button>
        </div>
      </div>

      {errorMsg && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{errorMsg}</div>}
      {successMsg && <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg mb-4 text-sm">{successMsg}</div>}

      {showImport && (
        <ImportEmployeesModal
          onClose={() => setShowImport(false)}
          onImported={() => { refreshUsers(); loadOthers(); }}
        />
      )}

      {showForm && (
        <form ref={formRef} onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="text-lg font-semibold">{editingUser ? 'Edit Employee' : 'Add New Employee'}</h3>
            {editingUser && <span className="text-xs text-slate-400">{editingUser.email}</span>}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium mb-2">First Name *</label>
              <input type="text" value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} required className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Last Name *</label>
              <input type="text" value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} required className={INPUT} />
            </div>
            {!editingUser && (
              <>
                <div>
                  <label className="block text-sm font-medium mb-2">Email * (any email allowed)</label>
                  <input
                    type="email"
                    placeholder="e.g. gmail@gmail.com or name@company.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                    className={INPUT}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Password *</label>
                  <input type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} required minLength={8} className={INPUT} />
                </div>
              </>
            )}
            {editingUser && (
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-2">New Password (optional)</label>
                <input type="password" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} minLength={8} className={INPUT} />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
            <div>
              <label className="block text-sm font-medium mb-2">Employee ID (optional)</label>
              <input type="text" maxLength={40} placeholder="e.g. EMP-001" value={formData.employeeId} onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })} className={INPUT} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Select Supervisor</label>
              <select value={formData.supervisorId} onChange={(e) => setFormData({ ...formData, supervisorId: e.target.value })} className={INPUT}>
                <option value="">-- Select Supervisor --</option>
                {supervisors.map((s: any) => <option key={s.id} value={s.id}>{s.name} ({s.email})</option>)}
              </select>
              {supervisors.length === 0 && <p className="text-xs text-slate-500 mt-1">No supervisors yet. Add them from the Leave Policy page.</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Role *</label>
              <select value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })} className={INPUT}>
                {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Department</label>
              <select value={formData.departmentId} onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })} className={INPUT}>
                <option value="">-- Select Department --</option>
                {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                Designation
                <button type="button" onClick={() => setQuickCreate('designation')} className="text-xs text-blue-400 hover:text-blue-300">+ Quick Add</button>
              </label>
              <select value={formData.designationId} onChange={(e) => setFormData({ ...formData, designationId: e.target.value })} className={INPUT}>
                <option value="">-- Select Designation --</option>
                {designations.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 flex items-center gap-2">
                Branch
                <button type="button" onClick={() => setQuickCreate('branch')} className="text-xs text-blue-400 hover:text-blue-300">+ Quick Add</button>
              </label>
              <select value={formData.branchId} onChange={(e) => setFormData({ ...formData, branchId: e.target.value })} className={INPUT}>
                <option value="">-- Select Branch --</option>
                {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          </div>

          {isAdmin && (
            <label className="flex items-start gap-3 bg-slate-900 text-white border border-slate-700 rounded-xl p-4 mb-5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.exemptFromAttendance}
                onChange={(e) => setFormData({ ...formData, exemptFromAttendance: e.target.checked })}
                className="mt-1 h-4 w-4 accent-green-600"
              />
              <span>
                <span className="block text-sm font-semibold">Exempt from Check-In/Check-Out</span>
                <span className="block text-xs text-slate-400 mt-1">Full salary with no attendance deduction. Attendance reports show &quot;Exempt&quot;.</span>
              </span>
            </label>
          )}

          {formData.role === 'COMPANY_ADMIN' ? (
            <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 mb-5 flex items-start gap-3">
              <span className="text-2xl">{'\u{1F6E1}\uFE0F'}</span>
              <div>
                <p className="text-sm font-semibold">Full access</p>
                <p className="text-xs text-slate-400 mt-1">Company Admins can use every feature. Permissions only apply to Employees and Technicians.</p>
              </div>
            </div>
          ) : allPermissions.length > 0 ? (
            <div className="mb-5">
              <>
                {isIsp && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium mb-2">ISP Job Profile (filters the permission list)</label>
                    <select value={profile} onChange={(e) => applyProfile(e.target.value)} className={INPUT}>
                      {PROFILES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
                    </select>
                  </div>
                )}
                <PermissionsEditor allPermissions={shownPermissions} value={permissions} onChange={setPermissions} defaults={profileKeys ? profileKeys : DEFAULT_PERMISSIONS} />
              </>
            </div>
          ) : null}

          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
              {saving ? 'Saving...' : editingUser ? 'Update' : 'Create Employee'}
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="px-6 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
          </div>
        </form>
      )}

      {quickCreate && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Quick Add {quickCreate === 'designation' ? 'Designation' : 'Branch'}</h3>
            <input type="text" placeholder={`Enter ${quickCreate} name`} value={quickName} onChange={(e) => setQuickName(e.target.value)} className={INPUT + ' mb-4'} onKeyDown={(e) => e.key === 'Enter' && handleQuickCreate()} />
            <div className="flex gap-2">
              <button onClick={handleQuickCreate} className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">Create</button>
              <button onClick={() => { setQuickCreate(null); setQuickName(''); }} className="flex-1 px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg font-semibold">Cancel</button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3 items-center mb-6">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name, email or Employee ID..."
          className={INPUT + ' md:w-80'}
        />
        <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className={INPUT + ' md:w-56'}>
          <option value="">All Departments</option>
          {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
          <option value="none">{NO_DEPT}</option>
        </select>
        {filtering && (
          <button onClick={() => { setSearch(''); setDeptFilter(''); }} className="px-4 py-2 bg-slate-700 hover:bg-slate-600 rounded-lg text-sm font-semibold">Clear</button>
        )}
        <span className="text-sm text-slate-400">{employees.length} employee(s)</span>
      </div>

      {loading ? <p className="text-slate-400">Loading...</p> : employees.length === 0 ? (
        <p className="text-slate-400">{filtering ? 'No employees match your search.' : 'No employees found.'}</p>
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <div key={g.name}>
              <div className="flex items-center gap-3 mb-3">
                <h3 className="text-lg font-semibold text-white">{g.name}</h3>
                <span className="px-2 py-0.5 rounded-full bg-slate-700 text-slate-300 text-xs font-semibold">{g.list.length}</span>
              </div>
              <div className="hidden md:block bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-700">
                    <tr>
                      <th className="px-4 py-3">Emp ID</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Designation</th>
                      <th className="px-4 py-3">Supervisor</th>
                      <th className="px-4 py-3">Permissions</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.list.map((emp: any) => renderRow(emp))}
                  </tbody>
                </table>
              </div>
              <div className="md:hidden space-y-3">
                {g.list.map((emp: any) => renderCard(emp))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
