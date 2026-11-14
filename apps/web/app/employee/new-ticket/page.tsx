'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';

const API = process.env.NEXT_PUBLIC_API_URL ?? '/api';

interface Dept {
  id: string;
  name: string;
  description?: string | null;
}

interface Member {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  department?: { name: string } | null;
}

function priorityColor(p: string) {
  if (p === 'URGENT') return 'bg-red-500/20 text-red-400';
  if (p === 'HIGH') return 'bg-orange-500/20 text-orange-400';
  if (p === 'MEDIUM') return 'bg-yellow-500/20 text-yellow-400';
  return 'bg-blue-500/20 text-blue-400';
}

function statusColor(s: string) {
  if (s === 'OPEN') return 'bg-blue-500/20 text-blue-400';
  if (s === 'IN_PROGRESS') return 'bg-yellow-500/20 text-yellow-400';
  if (s === 'RESOLVED') return 'bg-green-500/20 text-green-400';
  return 'bg-slate-500/20 text-slate-400';
}

const emptyForm = { subject: '', description: '', priority: 'MEDIUM', departmentId: '', assignedToId: '' };

export default function NewTicket() {
  const [formData, setFormData] = useState(emptyForm);
  const [departments, setDepartments] = useState<Dept[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const getToken = () => {
    const token = localStorage.getItem('token');
    if (!token) {
      window.location.href = '/login';
      return null;
    }
    return token;
  };

  const loadTickets = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    try {
      const res = await fetch(`${API}/tickets?createdByMe=true`, { headers: { Authorization: `Bearer ${token}` } });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      const data = await res.json();
      setTickets(Array.isArray(data) ? data.slice(0, 10) : []);
    } catch {
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Departments come from Admin > Organization > Departments
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    (async () => {
      try {
        const res = await fetch(`${API}/tickets/departments`, { headers: { Authorization: `Bearer ${token}` } });
        const data = await res.json();
        const list: Dept[] = Array.isArray(data) ? data : [];
        setDepartments(list);
        if (list.length > 0) {
          setFormData((f) => (f.departmentId ? f : { ...f, departmentId: list[0].id }));
        }
      } catch {
        setDepartments([]);
      }
    })();
    loadTickets();
  }, [loadTickets]);

  // Employee list: members of the chosen department, or everyone
  useEffect(() => {
    const key = showAll ? 'all' : formData.departmentId;
    if (!key) {
      setMembers([]);
      return;
    }
    const token = getToken();
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`${API}/tickets/departments/${key}/members`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        const list: Member[] = Array.isArray(data) ? data : [];
        if (cancelled) return;
        setMembers(list);
        setFormData((f) => (list.some((m) => m.id === f.assignedToId) ? f : { ...f, assignedToId: '' }));
      } catch {
        if (!cancelled) setMembers([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [formData.departmentId, showAll]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (!formData.departmentId) {
      setError('Please select a department');
      return;
    }
    const token = getToken();
    if (!token) return;

    setSubmitting(true);
    try {
      const res = await fetch(`${API}/tickets`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          subject: formData.subject.trim(),
          description: formData.description.trim(),
          priority: formData.priority,
          departmentId: formData.departmentId,
          assignedToId: formData.assignedToId || undefined,
        }),
      });
      if (res.status === 401) {
        window.location.href = '/login';
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(Array.isArray(err.message) ? err.message.join(', ') : err.message || 'Could not create ticket');
      }
      setFormData({ ...emptyForm, departmentId: formData.departmentId });
      setSuccess('✅ Ticket created!');
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white focus:outline-none focus:border-blue-500';

  return (
    <div className="p-4 md:p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl md:text-3xl font-bold text-white">New Ticket</h2>
        <Link href="/employee/tickets" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm text-white">
          My Tickets
        </Link>
      </div>

      <form onSubmit={handleSubmit} className="bg-slate-800 border border-slate-700 rounded-xl p-4 md:p-6 mb-6 space-y-4">
        {error && <div className="bg-red-500/20 border border-red-500 text-red-400 p-3 rounded-lg text-sm">{error}</div>}
        {success && (
          <div className="bg-green-500/20 border border-green-500 text-green-400 p-3 rounded-lg text-sm">{success}</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Send To (Department) *</label>
            <select
              value={formData.departmentId}
              onChange={(e) => setFormData({ ...formData, departmentId: e.target.value, assignedToId: '' })}
              required
              className={inputClass}
            >
              {departments.length === 0 && <option value="">No departments found</option>}
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            {departments.length === 0 && (
              <p className="text-xs text-yellow-400 mt-1">Ask your admin to add departments in Organization.</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Employee (Optional)</label>
            <select
              value={formData.assignedToId}
              onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })}
              className={inputClass}
            >
              <option value="">-- Whole department --</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.firstName} {m.lastName}
                  {showAll && m.department?.name ? ` (${m.department.name})` : ''}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs text-slate-400 mt-2 cursor-pointer">
              <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
              Show all employees
            </label>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">Subject *</label>
          <input
            type="text"
            value={formData.subject}
            onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
            required
            maxLength={200}
            className={inputClass}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">Description *</label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            required
            rows={4}
            className={inputClass}
          />
        </div>

        <div className="max-w-xs">
          <label className="block text-sm font-medium text-slate-300 mb-2">Priority</label>
          <select
            value={formData.priority}
            onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
            className={inputClass}
          >
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
        </div>

        <button
          type="submit"
          disabled={submitting || departments.length === 0}
          className="px-6 py-2 bg-green-600 hover:bg-green-500 rounded-lg font-semibold text-white disabled:opacity-50"
        >
          {submitting ? 'Creating...' : 'Create Ticket'}
        </button>
      </form>

      <h3 className="text-lg font-semibold text-white mb-3">My Recent Requests</h3>
      {loading ? (
        <p className="text-slate-400">Loading...</p>
      ) : tickets.length === 0 ? (
        <p className="text-slate-400">No tickets yet.</p>
      ) : (
        <div className="bg-slate-800 border border-slate-700 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-4 py-3 text-white">Ticket #</th>
                <th className="px-4 py-3 text-white">Subject</th>
                <th className="px-4 py-3 text-white">Sent To</th>
                <th className="px-4 py-3 text-white">Assigned</th>
                <th className="px-4 py-3 text-white">Priority</th>
                <th className="px-4 py-3 text-white">Status</th>
                <th className="px-4 py-3 text-white">Actions</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <tr key={t.id} className="border-t border-slate-700">
                  <td className="px-4 py-4 font-mono text-sm text-slate-300">{t.ticketNumber}</td>
                  <td className="px-4 py-4 text-white">{t.subject}</td>
                  <td className="px-4 py-4">
                    <span className="px-2 py-1 rounded text-xs font-semibold bg-slate-700 text-slate-200">{t.target || '—'}</span>
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-300">
                    {t.assignedTo ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}` : 'Unassigned'}
                  </td>
                  <td className="px-4 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${priorityColor(t.priority)}`}>{t.priority}</span>
                  </td>
                  <td className="px-4 py-4">
                    <span className={`px-2 py-1 rounded text-xs font-semibold ${statusColor(t.status)}`}>{t.status}</span>
                  </td>
                  <td className="px-4 py-4">
                    <Link
                      href={`/employee/tickets/${t.id}`}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-500 rounded text-xs font-semibold text-white"
                    >
                      💬 Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}