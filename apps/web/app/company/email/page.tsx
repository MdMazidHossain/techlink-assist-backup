'use client';
import { useEffect, useState } from 'react';

export default function EmailCampaignPage() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [selected, setSelected] = useState<any>(null);
  const [sending, setSending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [manualEmailInput, setManualEmailInput] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    subject: '',
    body: '',
    recipientType: 'ALL',
    departmentId: '',
    role: '',
    recipientIds: [] as string[],
    manualEmails: [] as string[],
  });

  const getToken = () => localStorage.getItem('token');

  const fetchData = async () => {
    const token = getToken();
    if (!token) { window.location.href = '/login'; return; }
    const headers = { Authorization: `Bearer ${token}` };
    try {
      const [cRes, uRes, dRes] = await Promise.all([
        fetch('/api/email-campaigns', { headers }).then(r => r.json()),
        fetch('/api/users', { headers }).then(r => r.json()),
        fetch('/api/organization/departments', { headers }).then(r => r.json()),
      ]);
      
      console.log('Users API Response:', uRes);
      
      setCampaigns(Array.isArray(cRes) ? cRes : []);
      setUsers(Array.isArray(uRes) ? uRes.filter((u: any) => u.role !== 'SUPER_ADMIN' && u.status === 'ACTIVE') : []);
      setDepartments(Array.isArray(dRes) ? dRes : []);
    } catch (err) {
      console.error('Fetch error:', err);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const previewRecipients = async () => {
    const token = getToken();
    try {
      const res = await fetch('/api/email-campaigns/preview-recipients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      console.log('Preview API response:', data);
      setPreviewCount(data.count || 0);
    } catch { setPreviewCount(0); }
  };

  useEffect(() => {
    if (showForm) previewRecipients();
  }, [formData.recipientType, formData.departmentId, formData.role, formData.recipientIds.length, formData.manualEmails.length, showForm]);

  const addManualEmail = () => {
    const email = manualEmailInput.trim();
    if (!email) return;
    if (!email.includes('@')) { alert('Invalid email'); return; }
    if (formData.manualEmails.includes(email)) { alert('Email already added'); return; }
    
    setFormData({ ...formData, manualEmails: [...formData.manualEmails, email] });
    setManualEmailInput('');
  };

  const removeManualEmail = (email: string) => {
    setFormData({ ...formData, manualEmails: formData.manualEmails.filter(e => e !== email) });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const token = getToken();
    
    try {
      const res = await fetch('/api/email-campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(formData),
      });
      
      const data = await res.json();
      
      if (res.ok) {
        setShowForm(false);
        setPreviewCount(null);
        setFormData({ name: '', subject: '', body: '', recipientType: 'ALL', departmentId: '', role: '', recipientIds: [], manualEmails: [] });
        setManualEmailInput('');
        fetchData();
        alert(`✅ Campaign created with ${data.recipients?.length || 0} recipients`);
      } else {
        setError(data.message || 'Failed');
      }
    } catch (err: any) {
      setError(err.message || 'Network error');
    }
  };

  const toggleUserSelection = (userId: string) => {
    setFormData((prev) => ({
      ...prev,
      recipientIds: prev.recipientIds.includes(userId)
        ? prev.recipientIds.filter((id) => id !== userId)
        : [...prev.recipientIds, userId],
    }));
  };

  const sendCampaign = async (id: string) => {
    if (!confirm('Send this email to all recipients?')) return;
    setSending(id);
    const token = getToken();
    try {
      const res = await fetch(`/api/email-campaigns/${id}/send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        alert(`✅ Sent to ${data.sentCount} recipients`);
        fetchData();
      }
    } finally { setSending(null); }
  };

  const openDetails = async (id: string) => {
    const token = getToken();
    const res = await fetch(`/api/email-campaigns/${id}`, { headers: { Authorization: `Bearer ${token}` } });
    setSelected(await res.json());
  };

  const getStatusColor = (s: string) => {
    if (s === 'SENT') return 'bg-green-500/20 text-green-400';
    if (s === 'SENDING') return 'bg-yellow-500/20 text-yellow-400';
    if (s === 'FAILED') return 'bg-red-500/20 text-red-400';
    return 'bg-slate-500/20 text-slate-400';
  };

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold">Email Campaigns</h2>
          <p className="text-slate-400 text-sm mt-1">Send bulk emails to anyone</p>
        </div>
        <button onClick={() => setShowForm(!showForm)} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm">
          {showForm ? 'Cancel' : '+ New Campaign'}
        </button>
      </div>

      {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg mb-4 text-sm">{error}</div>}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Campaign Name *</label>
              <input type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Recipients *</label>
              <select value={formData.recipientType} onChange={(e) => setFormData({ ...formData, recipientType: e.target.value, recipientIds: [], departmentId: '', role: '', manualEmails: [] })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg">
                <option value="ALL">👥 All Employees</option>
                <option value="DEPARTMENT">🏢 By Department</option>
                <option value="ROLE">👔 By Role</option>
                <option value="SPECIFIC">🎯 Specific Users</option>
                <option value="MANUAL_EMAILS">✉️ Type Custom Emails</option>
              </select>
            </div>
          </div>

          {formData.recipientType === 'DEPARTMENT' && (
            <select value={formData.departmentId} onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" required>
              <option value="">-- Select Department --</option>
              {departments.map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}

          {formData.recipientType === 'ROLE' && (
            <select value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" required>
              <option value="">-- Select Role --</option>
              <option value="EMPLOYEE">Employees</option>
              <option value="TECHNICIAN">Technicians</option>
              <option value="COMPANY_ADMIN">Company Admins</option>
            </select>
          )}

          {formData.recipientType === 'SPECIFIC' && (
            <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
              <div className="flex justify-between items-center mb-3">
                <label className="text-sm font-medium">Select Users ({formData.recipientIds.length} selected)</label>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setFormData({ ...formData, recipientIds: users.map(u => u.id) })} className="text-xs text-blue-400 hover:text-blue-300">Select All</button>
                  <button type="button" onClick={() => setFormData({ ...formData, recipientIds: [] })} className="text-xs text-red-400 hover:text-red-300">Clear</button>
                </div>
              </div>
              {users.length === 0 ? (
                <div className="bg-yellow-500/10 border border-yellow-500/50 rounded p-3">
                  <p className="text-yellow-400 text-sm">No employees loaded. Please use "Type Custom Emails" option instead.</p>
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-1">
                  {users.map((u: any) => (
                    <label key={u.id} className="flex items-center gap-2 cursor-pointer p-2 hover:bg-slate-800 rounded">
                      <input type="checkbox" checked={formData.recipientIds.includes(u.id)} onChange={() => toggleUserSelection(u.id)} className="w-4 h-4" />
                      <span className="text-sm">{u.firstName} {u.lastName} ({u.email})</span>
                      <span className="text-xs text-slate-500 ml-auto">{u.role}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {formData.recipientType === 'MANUAL_EMAILS' && (
            <div className="bg-slate-900 border border-slate-700 rounded-lg p-4">
              <label className="block text-sm font-medium mb-2">Type Email Addresses</label>
              <div className="flex gap-2 mb-3">
                <input
                  type="email"
                  value={manualEmailInput}
                  onChange={(e) => setManualEmailInput(e.target.value)}
                  placeholder="email@example.com"
                  className="flex-1 px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg"
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addManualEmail())}
                />
                <button type="button" onClick={addManualEmail} className="px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold">Add</button>
              </div>
              {formData.manualEmails.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs text-slate-400 mb-2">{formData.manualEmails.length} email(s) added:</p>
                  {formData.manualEmails.map((email) => (
                    <div key={email} className="flex justify-between items-center bg-slate-800 px-3 py-2 rounded">
                      <span className="text-sm">{email}</span>
                      <button type="button" onClick={() => removeManualEmail(email)} className="text-red-400 hover:text-red-300 text-sm">✕</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {previewCount !== null && (
            <div className={`rounded-lg p-3 ${previewCount > 0 ? 'bg-green-500/10 border border-green-500/50' : 'bg-red-500/10 border border-red-500/50'}`}>
              <p className={`text-sm ${previewCount > 0 ? 'text-green-400' : 'text-red-400'}`}>
                📧 {previewCount} recipient{previewCount !== 1 ? 's' : ''} will receive this email
              </p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-2">Subject *</label>
            <input type="text" value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })} required className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Email Body *</label>
            <textarea value={formData.body} onChange={(e) => setFormData({ ...formData, body: e.target.value })} required rows={8} className="w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg" placeholder="Write your email content here..." />
          </div>

          <button type="submit" disabled={previewCount === 0} className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold disabled:opacity-50">
            Save as Draft ({previewCount || 0} recipients)
          </button>
        </form>
      )}

      {loading ? <p className="text-slate-400">Loading...</p> : campaigns.length === 0 ? (
        <div className="bg-slate-800 border border-slate-700 rounded-xl p-8 text-center">
          <p className="text-slate-400 mb-2">No email campaigns yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {campaigns.map((c: any) => (
            <div key={c.id} className="bg-slate-800 border border-slate-700 rounded-xl p-4">
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-slate-400">{c.subject}</p>
                  <p className="text-xs text-slate-500 mt-1">{c.recipientType} • {c._count?.recipients || 0} recipients</p>
                </div>
                <span className={`px-2 py-1 rounded text-xs font-semibold ${getStatusColor(c.status)}`}>{c.status}</span>
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => openDetails(c.id)} className="px-3 py-1 bg-slate-700 hover:bg-slate-600 rounded text-xs font-semibold">View</button>
                {c.status === 'DRAFT' && (
                  <button onClick={() => sendCampaign(c.id)} disabled={sending === c.id} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold disabled:opacity-50">
                    {sending === c.id ? 'Sending...' : '📧 Send Now'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50">
          <div className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between mb-4">
              <div>
                <h3 className="text-xl font-bold">{selected.name}</h3>
                <p className="text-sm text-slate-400">{selected.subject}</p>
              </div>
              <button onClick={() => setSelected(null)} className="text-slate-400 hover:text-white text-2xl">✕</button>
            </div>
            <div className="bg-slate-900 rounded-lg p-4 mb-4">
              <p className="text-xs text-slate-500 mb-2">Email Body:</p>
              <div className="text-sm whitespace-pre-wrap">{selected.body}</div>
            </div>
            <h4 className="font-semibold mb-2">📊 Recipients ({selected.recipients?.length || 0})</h4>
            <div className="bg-slate-900 rounded-lg p-3 max-h-60 overflow-y-auto">
              {selected.recipients?.map((r: any) => (
                <div key={r.id} className="flex justify-between py-1 text-sm border-b border-slate-800">
                  <span>{r.name} ({r.email})</span>
                  <span className={`text-xs ${r.status === 'SENT' ? 'text-green-400' : r.status === 'FAILED' ? 'text-red-400' : 'text-slate-400'}`}>{r.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

