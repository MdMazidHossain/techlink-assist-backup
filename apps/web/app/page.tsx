'use client';

import { useEffect, useState } from 'react';

const COMPANY = 'TechLink Assist';
const EMAIL = 'techlinkassist.info67@gmail.com';
const PHONE = '+880 1607-337167';
const WHATSAPP = 'https://wa.me/8801607337167';
const ADDRESS = 'Dhaka, Bangladesh';

const SOCIALS = [
  { name: 'Facebook', href: 'https://www.facebook.com/share/19i5mbyGeP', d: 'M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z' },
  { name: 'WhatsApp', href: WHATSAPP, d: 'M21 11.500a8.380 8.380 0 0 1-.900 3.800 8.500 8.500 0 0 1-7.600 4.700 8.380 8.380 0 0 1-3.800-.900L3 21l1.900-5.700a8.380 8.380 0 0 1-.900-3.800 8.500 8.500 0 0 1 4.700-7.600 8.380 8.380 0 0 1 3.800-.900h.500a8.480 8.480 0 0 1 8 8z' },
  { name: 'LinkedIn', href: '', d: 'M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4z' },
  { name: 'Twitter', href: '', d: 'M23 3a10.900 10.900 0 0 1-3.140 1.530 4.480 4.480 0 0 0-7.860 3v1A10.660 10.660 0 0 1 3 4s-4 9 5 13a11.640 11.640 0 0 1-7 2c9 5 20 0 20-11.500a4.500 4.500 0 0 0-.080-.830A7.720 7.720 0 0 0 23 3z' },
].filter((s) => s.href && s.href.length > 0);

const P = {
  inbox: 'M22 12h-6l-2 3h-4l-2-3H2M5.450 5.110L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.450-6.890A2 2 0 0 0 16.760 4H7.240a2 2 0 0 0-1.790 1.110z',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.870M16 3.130a4 4 0 0 1 0 7.750',
  box: 'M21 16V8a2 2 0 0 0-1-1.730l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.730l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.270 6.960L12 12.010l8.730-5.050M12 22.080V12',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
  card: 'M1 4h22v16H1zM1 10h22',
  dollar: 'M12 1v22M17 5H9.500a3.500 3.500 0 0 0 0 7h5a3.500 3.500 0 0 1 0 7H6',
  calendar: 'M3 4h18v18H3zM16 2v4M8 2v4M3 10h18',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  chart: 'M18 20V10M12 20V4M6 20v-6',
  chat: 'M21 11.500a8.380 8.380 0 0 1-.900 3.800 8.500 8.500 0 0 1-7.600 4.700 8.380 8.380 0 0 1-3.800-.900L3 21l1.900-5.700a8.380 8.380 0 0 1-.900-3.800 8.500 8.500 0 0 1 4.700-7.600 8.380 8.380 0 0 1 3.800-.900h.500a8.480 8.480 0 0 1 8 8z',
  building: 'M3 21h18M5 21V5l7-3 7 3v16M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  wrench: 'M14.700 6.300a1 1 0 0 0 0 1.400l1.600 1.600a1 1 0 0 0 1.400 0l3.770-3.770a6 6 0 0 1-7.940 7.940l-6.910 6.910a2.120 2.120 0 0 1-3-3l6.910-6.910a6 6 0 0 1 7.940-7.940l-3.760 3.760z',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15.300 15.300 0 0 1 4 10 15.300 15.300 0 0 1-4 10 15.300 15.300 0 0 1-4-10 15.300 15.300 0 0 1 4-10z',
  crown: 'M2 20h20M4 17L2 7l5 4 5-7 5 7 5-4-2 10z',
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6',
  phone: 'M22 16.920v3a2 2 0 0 1-2.180 2 19.790 19.790 0 0 1-8.630-3.070 19.500 19.500 0 0 1-6-6 19.790 19.790 0 0 1-3.070-8.670A2 2 0 0 1 4.110 2h3a2 2 0 0 1 2 1.720 12.840 12.840 0 0 0 .7 2.810 2 2 0 0 1-.45 2.110L8.090 9.910a16 16 0 0 0 6 6l1.270-1.270a2 2 0 0 1 2.110-.45 12.840 12.840 0 0 0 2.810.7A2 2 0 0 1 22 16.920z',
  pin: 'M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  check: 'M20 6L9 17l-5-5',
  down: 'M6 9l6 6 6-6',
  menu: 'M3 12h18M3 6h18M3 18h18',
  close: 'M18 6L6 18M6 6l12 12',
  arrow: 'M5 12h14M12 5l7 7-7 7',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
};

function Icon({ d, className = 'w-6 h-6' }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={d} />
    </svg>
  );
}

const SERVICES = [
  {
    title: 'Helpdesk & Ticketing',
    icon: P.inbox,
    tone: 'blue',
    desc: 'Every support request in one organised queue, from the moment an employee reports a problem to the moment it is solved.',
    points: ['Create and track tickets with priority and status', 'Assign work to the right technician', 'Live chat inside every ticket', 'Complete history for every request'],
    wide: true,
  },
  {
    title: 'HR & Payroll',
    icon: P.dollar,
    tone: 'purple',
    desc: 'Run your people operations without spreadsheets.',
    points: ['Attendance with clock in and clock out', 'Leave and holiday calendar', 'Salary slips for every employee'],
    wide: false,
  },
  {
    title: 'Inventory & Assets',
    icon: P.box,
    tone: 'blue',
    desc: 'Know exactly what equipment you own and who is using it.',
    points: ['Laptops, devices and network gear', 'Assign assets to employees', 'Maintenance and service records'],
    wide: false,
  },
  {
    title: 'SLA Management',
    icon: P.clock,
    tone: 'purple',
    desc: 'Set response and resolution targets for each client and keep every promise you make. See at a glance which tickets are close to breaching their deadline.',
    points: ['Response and resolution targets', 'Priority-based deadlines', 'Performance reports for your team'],
    wide: true,
  },
];

const MORE = [
  { title: 'Real-time Live Chat', icon: P.chat, desc: 'Talk to the technician right inside the ticket.' },
  { title: 'Role-based Access', icon: P.lock, desc: 'Every person sees only what they are allowed to see.' },
  { title: 'Separate Company Data', icon: P.shield, desc: 'Each company works in its own secure space.' },
  { title: 'Reports & Insights', icon: P.chart, desc: 'Understand workload and team performance quickly.' },
];

const PORTALS = [
  { title: 'Company Admin', desc: 'Run your whole IT operation: employees, assets, tickets, billing and reports.', icon: P.building, soon: false },
  { title: 'Employee', desc: 'Raise tickets, chat with support, and follow every request until it is done.', icon: P.user, soon: false },
  { title: 'Technician', desc: 'See assigned jobs, update progress and close work from one screen.', icon: P.wrench, soon: false },
  { title: 'Network & ISP', desc: 'Dedicated tools for network and ISP service teams.', icon: P.globe, soon: true },
  { title: 'Super Admin', desc: 'Manage companies, subscriptions and platform-wide settings.', icon: P.crown, soon: false },
];

const STEPS = [
  { n: '1', title: 'Sign Up', desc: 'Create your company account in a few minutes. No complicated setup.' },
  { n: '2', title: 'Add Employees & Assets', desc: 'Bring in your team members, devices and equipment, and set their roles.' },
  { n: '3', title: 'Start Managing', desc: 'Handle tickets, people, inventory and billing from one dashboard.' },
];

const WHY = [
  { title: 'One platform, not five tools', desc: 'Stop switching between helpdesk, HR, inventory and billing software.', icon: P.globe },
  { title: 'Built for IT companies', desc: 'Designed around how IT service providers actually work every day.', icon: P.wrench },
  { title: 'Clear for every role', desc: 'Admins, technicians and employees each get a simple, focused portal.', icon: P.users },
  { title: 'Secure by design', desc: 'Role-based permissions and separate data for each company.', icon: P.shield },
];

const FAQ = [
  { q: 'What is ' + COMPANY + '?', a: COMPANY + ' is an all-in-one platform that helps IT companies manage support tickets, assets, employees, HR and billing from a single place.' },
  { q: 'Who is it for?', a: 'IT service providers and managed support companies that handle requests from employees or clients and need to keep their team, equipment and service quality organised.' },
  { q: 'Do my employees and technicians get their own access?', a: 'Yes. Each role has its own portal, so admins, technicians and employees only see the tools and information that are meant for them.' },
  { q: 'Is my company data kept separate from others?', a: 'Yes. Every company works in its own space, and access inside the company is controlled by roles and permissions.' },
  { q: 'How do I get started?', a: 'Use the Start Free Trial button or send us an inquiry from the contact section. We will get back to you and help you set up.' },
];

const MOCK_ROWS = [
  { id: 'TKT-1042', subject: 'Cannot connect to office VPN', pri: 'High', st: 'In Progress', pc: 'text-orange-300 bg-orange-500/15', sc: 'text-blue-300 bg-blue-500/15' },
  { id: 'TKT-1041', subject: 'New laptop setup for new joiner', pri: 'Medium', st: 'Open', pc: 'text-yellow-300 bg-yellow-500/15', sc: 'text-purple-300 bg-purple-500/15' },
  { id: 'TKT-1039', subject: 'Printer not responding on 2nd floor', pri: 'Low', st: 'Resolved', pc: 'text-green-300 bg-green-500/15', sc: 'text-green-300 bg-green-500/15' },
  { id: 'TKT-1037', subject: 'Email access request', pri: 'Medium', st: 'Open', pc: 'text-yellow-300 bg-yellow-500/15', sc: 'text-purple-300 bg-purple-500/15' },
];

const DEMO_TABS = [
  { id: 'tickets', label: 'Tickets', icon: P.inbox, sub: 'Track and resolve support requests' },
  { id: 'employees', label: 'Employees', icon: P.users, sub: 'Manage your team and their roles' },
  { id: 'inventory', label: 'Inventory', icon: P.box, sub: 'Monitor equipment and stock levels' },
  { id: 'attendance', label: 'Attendance', icon: P.calendar, sub: "Today's clock in and leave status" },
  { id: 'payroll', label: 'Payroll', icon: P.dollar, sub: 'Monthly salary and payslips' },
  { id: 'reports', label: 'Reports', icon: P.chart, sub: 'Performance and service insights' },
];

const BADGE: Record<string, string> = {
  High: 'text-orange-300 bg-orange-500/15 border-orange-500/25',
  Medium: 'text-yellow-300 bg-yellow-500/15 border-yellow-500/25',
  Low: 'text-green-300 bg-green-500/15 border-green-500/25',
  'In Progress': 'text-blue-300 bg-blue-500/15 border-blue-500/25',
  Open: 'text-purple-300 bg-purple-500/15 border-purple-500/25',
  Resolved: 'text-green-300 bg-green-500/15 border-green-500/25',
  Admin: 'text-blue-300 bg-blue-500/15 border-blue-500/25',
  Technician: 'text-purple-300 bg-purple-500/15 border-purple-500/25',
  Employee: 'text-slate-300 bg-white/5 border-white/10',
  Present: 'text-green-300 bg-green-500/15 border-green-500/25',
  Late: 'text-yellow-300 bg-yellow-500/15 border-yellow-500/25',
  'On Leave': 'text-purple-300 bg-purple-500/15 border-purple-500/25',
  'In stock': 'text-green-300 bg-green-500/15 border-green-500/25',
  'Low stock': 'text-orange-300 bg-orange-500/15 border-orange-500/25',
  'Slip ready': 'text-blue-300 bg-blue-500/15 border-blue-500/25',
};

function Badge({ text }: { text: string }) {
  return (
    <span className={'px-2.5 py-1 rounded-full border text-xs whitespace-nowrap ' + (BADGE[text] || 'text-slate-300 bg-white/5 border-white/10')}>
      {text}
    </span>
  );
}

function Avatar({ name }: { name: string }) {
  const initials = name.split(' ').map((n) => n[0]).join('');
  return (
    <div className="w-9 h-9 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-xs font-semibold">
      {initials}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/5 bg-white/[0.02] p-3 sm:p-4 transition-colors hover:border-blue-500/40 hover:bg-white/[0.05]">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-xl sm:text-2xl font-bold">{value}</div>
    </div>
  );
}

const ROW = 'flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 text-left transition-colors hover:border-blue-500/40 hover:bg-white/[0.05]';

function DashboardPreview() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % DEMO_TABS.length), 3000);
    return () => clearTimeout(t);
  }, [active, paused]);

  const tab = DEMO_TABS[active];
  const C = 2 * Math.PI * 34;
  const trend = [12, 18, 14, 22, 17, 25, 20];
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  const renderTab = () => {
    if (tab.id === 'tickets') {
      return (
        <>
          <div className="grid grid-cols-3 gap-3 mb-5">
            <Stat label="Open" value="12" />
            <Stat label="In Progress" value="8" />
            <Stat label="Resolved" value="31" />
          </div>
          <div className="space-y-2">
            {[
              { id: 'TKT-1042', subject: 'Cannot connect to office VPN', pri: 'High', st: 'In Progress' },
              { id: 'TKT-1041', subject: 'New laptop setup for new joiner', pri: 'Medium', st: 'Open' },
              { id: 'TKT-1039', subject: 'Printer not responding on 2nd floor', pri: 'Low', st: 'Resolved' },
            ].map((r) => (
              <div key={r.id} className={ROW}>
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">{r.id}</div>
                  <div className="text-sm truncate">{r.subject}</div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <span className="hidden sm:inline-flex"><Badge text={r.pri} /></span>
                  <Badge text={r.st} />
                </div>
              </div>
            ))}
          </div>
        </>
      );
    }

    if (tab.id === 'employees') {
      return (
        <div className="space-y-2">
          {[
            { name: 'John Doe', role: 'Admin' },
            { name: 'Jane Smith', role: 'Technician' },
            { name: 'Mike Johnson', role: 'Employee' },
          ].map((e) => (
            <div key={e.name} className={ROW}>
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={e.name} />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{e.name}</div>
                  <div className="text-xs text-slate-500">Active</div>
                </div>
              </div>
              <Badge text={e.role} />
            </div>
          ))}
        </div>
      );
    }

    if (tab.id === 'inventory') {
      return (
        <div className="space-y-2">
          {[
            { item: 'Laptop', qty: 20 },
            { item: 'Printer', qty: 5 },
            { item: 'Router', qty: 3 },
          ].map((i) => (
            <div key={i.item} className={ROW}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{i.item}</span>
                  <span className="text-sm text-slate-400">{i.qty} in stock</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500" style={{ width: Math.min(100, (i.qty / 25) * 100) + '%' }} />
                </div>
              </div>
              <Badge text={i.qty <= 3 ? 'Low stock' : 'In stock'} />
            </div>
          ))}
        </div>
      );
    }

    if (tab.id === 'attendance') {
      return (
        <div className="space-y-2">
          {[
            { name: 'John Doe', st: 'Present', time: '09:00 AM' },
            { name: 'Jane Smith', st: 'Late', time: '09:15 AM' },
            { name: 'Mike Johnson', st: 'On Leave', time: '-' },
          ].map((a) => (
            <div key={a.name} className={ROW}>
              <div className="flex items-center gap-3 min-w-0">
                <Avatar name={a.name} />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{a.name}</div>
                  <div className="text-xs text-slate-500">Clock in: {a.time}</div>
                </div>
              </div>
              <Badge text={a.st} />
            </div>
          ))}
        </div>
      );
    }

    if (tab.id === 'payroll') {
      return (
        <>
          <div className="grid grid-cols-2 gap-3 mb-5">
            <Stat label="Total this month" value="$4,700" />
            <Stat label="Employees paid" value="3" />
          </div>
          <div className="space-y-2">
            {[
              { name: 'John Doe', amt: '$2,000' },
              { name: 'Jane Smith', amt: '$1,500' },
              { name: 'Mike Johnson', amt: '$1,200' },
            ].map((p) => (
              <div key={p.name} className={ROW}>
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={p.name} />
                  <div className="text-sm font-medium truncate">{p.name}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-semibold">{p.amt}</span>
                  <span className="hidden sm:inline-flex"><Badge text="Slip ready" /></span>
                </div>
              </div>
            ))}
          </div>
        </>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="md:col-span-2 rounded-xl border border-white/5 bg-white/[0.02] p-4 transition-colors hover:border-blue-500/40">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Ticket Trend</span>
            <span className="text-xs text-slate-500">Last 7 days</span>
          </div>
          <div className="mt-4 flex items-end gap-2 h-28">
            {trend.map((v, i) => (
              <div key={i} className="flex-1 h-full flex flex-col justify-end">
                <div className="w-full rounded-t bg-gradient-to-t from-blue-500/70 to-purple-500/70" style={{ height: (v / 25) * 100 + '%' }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            {days.map((d) => (
              <div key={d} className="flex-1 text-center text-[10px] text-slate-500">{d}</div>
            ))}
          </div>
        </div>
        <div className="space-y-3">
          <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 flex items-center gap-4 transition-colors hover:border-blue-500/40">
            <svg viewBox="0 0 80 80" className="w-16 h-16 shrink-0">
              <defs>
                <linearGradient id="tl-ring" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="100%" stopColor="#a855f7" />
                </linearGradient>
              </defs>
              <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="8" />
              <circle cx="40" cy="40" r="34" fill="none" stroke="url(#tl-ring)" strokeWidth="8" strokeLinecap="round" strokeDasharray={0.95 * C + ' ' + C} transform="rotate(-90 40 40)" />
              <text x="40" y="45" textAnchor="middle" fontSize="16" fontWeight="700" fill="white">95%</text>
            </svg>
            <div>
              <div className="text-sm font-medium">SLA Compliance</div>
              <div className="text-xs text-slate-500">On-time resolution</div>
            </div>
          </div>
          <div className="rounded-xl border border-white/5 bg-white/[0.02] p-4 transition-colors hover:border-blue-500/40">
            <div className="text-xs text-slate-500">Total Employees</div>
            <div className="mt-1 text-2xl font-bold">50</div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="relative max-w-5xl mx-auto mt-16" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <style>{`@keyframes tl-progress{from{width:0}to{width:100%}}@keyframes tl-fade{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`}</style>
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-r from-blue-500/20 to-purple-500/20 blur-2xl" />
      <div className="relative rounded-2xl border border-white/10 bg-[#0a0f1e] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5 bg-white/[0.02]">
          <span className="w-3 h-3 rounded-full bg-red-400/70" />
          <span className="w-3 h-3 rounded-full bg-yellow-400/70" />
          <span className="w-3 h-3 rounded-full bg-green-400/70" />
          <span className="ml-4 text-xs text-slate-500">{COMPANY} · Dashboard</span>
          <span className="ml-auto text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full border border-white/10 text-slate-500">Sample data</span>
        </div>
        <div className="h-0.5 bg-white/5">
          <div
            key={active + (paused ? '-p' : '-r')}
            className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
            style={paused ? { width: '100%', opacity: 0.35 } : { animation: 'tl-progress 3s linear forwards' }}
          />
        </div>

        <div className="sm:hidden flex gap-2 overflow-x-auto px-4 py-3 border-b border-white/5">
          {DEMO_TABS.map((t, i) => (
            <button key={t.id} onClick={() => setActive(i)} className={'shrink-0 px-3 py-1.5 rounded-lg text-xs border transition-colors ' + (i === active ? 'bg-blue-500/15 text-blue-300 border-blue-500/30' : 'text-slate-400 border-white/10')}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex">
          <div className="hidden sm:flex flex-col gap-1 w-52 p-4 border-r border-white/5">
            {DEMO_TABS.map((t, i) => (
              <button
                key={t.id}
                onClick={() => setActive(i)}
                className={'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left border transition-colors ' + (i === active ? 'bg-blue-500/15 text-blue-300 border-blue-500/30' : 'text-slate-400 border-transparent hover:bg-white/5 hover:text-white')}
              >
                <Icon d={t.icon} className="w-4 h-4" />
                {t.label}
              </button>
            ))}
          </div>

          <div key={tab.id} className="flex-1 min-w-0 p-4 sm:p-6 min-h-[22rem]" style={{ animation: 'tl-fade 0.45s ease both' }}>
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="text-lg sm:text-xl font-semibold">{tab.label}</h3>
                <p className="text-xs sm:text-sm text-slate-500">{tab.sub}</p>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-green-300 px-2.5 py-1 rounded-full bg-green-500/10 border border-green-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-green-400" /> Live
              </span>
            </div>
            {renderTab()}
          </div>
        </div>
      </div>
    </div>
  );
}
const ZAP = 'M13 2L3 14h9l-1 8 10-12h-9l1-8z';
const CLIPBOARD = 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M9 2h6v4H9zM9 13l2 2 4-4';

const SERVICE_CARDS = [
  {
    title: 'Helpdesk & Ticketing',
    icon: P.inbox,
    tone: 'blue',
    desc: 'Create, assign and track every ticket in one place. Live chat lets technicians respond instantly, right inside the ticket.',
    auto: 'When a ticket is created, the technician is notified automatically. If an SLA is breached, the manager is alerted.',
    before: 'Chasing technicians by phone and email',
    after: 'Instant notifications, no follow-up calls',
  },
  {
    title: 'HR & Payroll',
    icon: P.dollar,
    tone: 'purple',
    desc: 'Attendance, leave and payroll together in one system. Generate salary slips and email them to employees with one click.',
    auto: 'When leave is approved, Attendance updates to On Leave automatically. Salaries are calculated from each employee\'s salary structure.',
    before: 'Salaries calculated by hand in spreadsheets',
    after: 'Calculated automatically, slips emailed in one click',
  },
  {
    title: 'Inventory & Assets',
    icon: P.box,
    tone: 'blue',
    desc: 'Track laptops, printers and network gear in a single list, and get alerted before stock runs out.',
    auto: 'Assigning an asset shows it on the employee\'s profile. When stock falls below 5, a purchase request is created.',
    before: 'Counting stock and guessing who has what',
    after: 'Always know what you own and who uses it',
  },
  {
    title: 'SLA Management',
    icon: P.clock,
    tone: 'purple',
    desc: 'Set response and resolution targets for every client, and see which tickets are close to missing their deadline.',
    auto: 'At 75% of the SLA time the technician gets a reminder. At 100% it is escalated to the manager.',
    before: 'Watching deadlines manually',
    after: 'Automatic reminders and escalation',
  },
  {
    title: 'Service Requests',
    icon: CLIPBOARD,
    tone: 'blue',
    desc: 'Employees can request VPN access, WiFi or a new laptop themselves, with no emails going back and forth.',
    auto: 'When a request is approved, a ticket is created automatically.',
    before: 'Requests lost in email threads',
    after: 'One clear request, one automatic ticket',
  },
  {
    title: 'Smart Troubleshooting Center',
    icon: P.wrench,
    tone: 'purple',
    desc: 'Guided auto-diagnosis and fixes for 11 common problems such as printer, network and software issues.',
    auto: 'Employees solve common problems on their own, so IT is not interrupted.',
    before: 'Every small issue becomes a ticket',
    after: 'Common problems solved by employees themselves',
  },
];

const IMPACT = [
  { title: 'Payroll', before: '2 days', after: '2 minutes', note: 'Salaries are calculated and salary slips are emailed automatically.' },
  { title: 'Leave Approval', before: 'Manual balance checking', after: 'Automatic balance update', note: 'Approve a leave and the balance and attendance update by themselves.' },
  { title: 'SLA Tracking', before: 'Manual tracking', after: 'Automatic alerts', note: 'Reminders and escalations go out before a deadline is missed.' },
];
export default function Home() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    document.documentElement.style.scrollBehavior = 'smooth';
  }, []);

  const handleInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent('Inquiry from ' + name);
    const body = encodeURIComponent('Name: ' + name + '\nEmail: ' + email + '\n\n' + message);
    window.location.href = 'mailto:' + EMAIL + '?subject=' + subject + '&body=' + body;
    setSent(true);
  };

  const grad = 'bg-gradient-to-r from-blue-400 via-blue-500 to-purple-500 bg-clip-text text-transparent';
  const card = 'group relative rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur p-5 sm:p-7 transition-all duration-300 hover:border-blue-500/50 hover:bg-white/[0.05] hover:-translate-y-0.5';
  const navLinks = [
    { label: 'Services', href: '#services' },
    { label: 'Portals', href: '#portals' },
    { label: 'How it works', href: '#how-it-works' },
    { label: 'FAQ', href: '#faq' },
    { label: 'Contact', href: '#contact' },
  ];

  return (
    <div className="min-h-screen bg-[#030712] text-white overflow-x-hidden">
      {/* NAV */}
      <header className="fixed top-0 inset-x-0 z-50 border-b border-white/5 bg-[#030712]/75 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-6 h-16">
          <a href="/" className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-lg font-bold shadow-lg shadow-blue-500/30 ring-1 ring-white/20">T</span>
            <span className="hidden sm:flex flex-col leading-tight">
              <span className="text-base font-semibold tracking-tight text-white">{COMPANY}</span>
              <span className="text-[10px] uppercase tracking-[0.18em] text-slate-500">IT Operations Platform</span>
            </span>
          </a>
          <nav className="hidden md:flex items-center gap-8 text-sm text-slate-400">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-white transition-colors">{l.label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <a href="/login" className="hidden sm:inline-block px-5 py-2 rounded-lg bg-blue-500 hover:bg-blue-400 text-sm font-semibold transition-colors">Sign In</a>
            <button onClick={() => setMenuOpen(!menuOpen)} className="md:hidden p-2 text-slate-300" aria-label="Menu">
              <Icon d={menuOpen ? P.close : P.menu} className="w-6 h-6" />
            </button>
          </div>
        </div>
        {menuOpen && (
          <div className="md:hidden border-t border-white/5 bg-[#030712] px-6 py-4 space-y-3">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="block text-slate-300 py-1">{l.label}</a>
            ))}
            <a href="/login" className="block text-center px-5 py-2.5 rounded-lg bg-blue-500 font-semibold">Sign In</a>
          </div>
        )}
      </header>

      {/* HERO */}
      <section className="relative pt-36 sm:pt-40 pb-16 px-6">
        <div
          className="absolute inset-0 opacity-50"
          style={{
            backgroundImage: 'linear-gradient(rgba(148,163,184,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.12) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(ellipse at top, black 20%, transparent 70%)',
            WebkitMaskImage: 'radial-gradient(ellipse at top, black 20%, transparent 70%)',
          }}
        />
        <div className="absolute top-8 left-1/4 w-[28rem] h-[28rem] rounded-full bg-blue-500/25 blur-[130px]" />
        <div className="absolute top-20 right-1/4 w-[28rem] h-[28rem] rounded-full bg-purple-500/25 blur-[130px]" />

        <div className="relative max-w-4xl mx-auto text-center">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 text-xs sm:text-sm text-blue-300">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
            Tickets · Assets · Employees · Billing
          </span>
          <h1 className="mt-6 text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.15]">
            The All-in-One Platform for <span className={grad}>Modern IT Companies</span>
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto">
            Streamline your IT operations with a unified platform for tickets, assets, employees, and billing.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
            <a href="#contact" className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-lg bg-blue-500 hover:bg-blue-400 font-semibold shadow-lg shadow-blue-500/30 transition-colors">
              Start Free Trial <Icon d={P.arrow} className="w-4 h-4" />
            </a>
            <a href="#how-it-works" className="px-8 py-3.5 rounded-lg border border-white/20 hover:border-blue-500 hover:text-blue-400 font-semibold transition-colors">Watch Demo</a>
          </div>
        </div>

        <DashboardPreview />
      </section>

      {/* TRUSTED BY */}
      <section className="px-6 py-16">
        <div className="max-w-5xl mx-auto text-center">
          <p className="text-sm uppercase tracking-[0.25em] text-slate-500">Trusted by 100+ IT Companies</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {['IT Support Firms', 'Managed Service Providers', 'Software Houses', 'System Integrators', 'Network & ISP Teams'].map((t) => (
              <span key={t} className="px-4 py-2 rounded-full border border-white/10 bg-white/[0.03] text-sm text-slate-400">{t}</span>
            ))}
          </div>
        </div>
      </section>

      {/* STATS */}
      <section className="px-6 pb-8">
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-4">
          {[['5', 'Role-based portals'], ['1', 'Unified platform'], ['Live', 'Ticket chat'], ['Secure', 'Separate company data']].map(([v, l]) => (
            <div key={l} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
              <div className={'text-3xl font-bold ' + grad}>{v}</div>
              <div className="mt-1 text-sm text-slate-400">{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* SERVICES */}
      <section id="services" className="px-4 sm:px-6 py-16 sm:py-24 scroll-mt-16">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-sm font-semibold text-blue-400 uppercase tracking-widest">Our Services</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold">Every service comes with automation built in</h2>
            <p className="mt-4 text-slate-400">Less manual work for your HR and IT admins, and more time for the work that matters.</p>
          </div>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {SERVICE_CARDS.map((s) => {
              const isBlue = s.tone === 'blue';
              return (
                <div key={s.title} className={card + ' flex flex-col overflow-hidden'}>
                  <div className={'absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl ' + (isBlue ? 'bg-blue-500/15' : 'bg-purple-500/15')} />
                  <div className="relative flex flex-col h-full">
                    <div className={'w-12 h-12 rounded-xl flex items-center justify-center ' + (isBlue ? 'bg-blue-500/15 text-blue-400' : 'bg-purple-500/15 text-purple-400')}>
                      <Icon d={s.icon} />
                    </div>
                    <h3 className="mt-5 text-xl font-semibold">{s.title}</h3>
                    <p className="mt-2 text-sm text-slate-400">{s.desc}</p>

                    <div className="mt-5 rounded-xl border border-blue-500/20 bg-blue-500/[0.06] p-4">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-300">
                        <Icon d={ZAP} className="w-4 h-4" /> Automation
                      </div>
                      <p className="mt-2 text-sm text-slate-300">{s.auto}</p>
                    </div>

                    <div className="mt-auto pt-5 grid grid-cols-2 gap-3">
                      <div className="rounded-lg border border-white/5 bg-white/[0.03] p-3">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">Before</div>
                        <div className="mt-1 text-xs text-slate-400">{s.before}</div>
                      </div>
                      <div className="rounded-lg border border-green-500/20 bg-green-500/[0.06] p-3">
                        <div className="text-[10px] uppercase tracking-wider text-green-400">After</div>
                        <div className="mt-1 text-xs text-slate-200">{s.after}</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AUTOMATION IMPACT */}
      <section className="px-6 pb-20">
        <div className="max-w-6xl mx-auto rounded-3xl border border-white/10 bg-gradient-to-br from-blue-500/[0.07] to-purple-500/[0.07] p-6 sm:p-12">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-sm font-semibold text-purple-400 uppercase tracking-widest">Automation Impact</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold">How Automation Saves Your Time</h2>
          </div>
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {IMPACT.map((i) => (
              <div key={i.title} className="rounded-2xl border border-white/10 bg-[#030712]/60 p-6 text-center transition-colors hover:border-blue-500/40">
                <div className="text-sm font-semibold text-slate-300">{i.title}</div>
                <div className="mt-5 text-sm text-slate-500 line-through">{i.before}</div>
                <div className="my-2 flex justify-center text-blue-400"><Icon d={P.arrow} className="w-5 h-5 rotate-90" /></div>
                <div className={'text-2xl font-bold ' + grad}>{i.after}</div>
                <p className="mt-4 text-xs text-slate-500">{i.note}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* WHY */}
      <section className="px-6 py-20">
        <div className="max-w-6xl mx-auto rounded-3xl border border-white/10 bg-gradient-to-br from-blue-500/[0.07] to-purple-500/[0.07] p-6 sm:p-14">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-purple-400 uppercase tracking-widest">Why {COMPANY}</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold">Less juggling. More getting things done.</h2>
          </div>
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-8">
            {WHY.map((w) => (
              <div key={w.title} className="flex gap-4">
                <div className="w-11 h-11 shrink-0 rounded-xl bg-white/5 text-blue-300 flex items-center justify-center"><Icon d={w.icon} className="w-5 h-5" /></div>
                <div>
                  <h3 className="font-semibold">{w.title}</h3>
                  <p className="mt-1 text-sm text-slate-400">{w.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PORTALS */}
      <section id="portals" className="px-4 sm:px-6 py-16 sm:py-20 scroll-mt-16">
        <div className="max-w-6xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-sm font-semibold text-blue-400 uppercase tracking-widest">Portals</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold">One platform, a portal for every role</h2>
            <p className="mt-4 text-slate-400">Each person logs in and lands on a screen built for their job.</p>
          </div>
          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {PORTALS.map((p) => {
              const inner = (
                <>
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 text-blue-300 flex items-center justify-center"><Icon d={p.icon} /></div>
                    {p.soon && <span className="text-xs px-3 py-1 rounded-full bg-purple-500/15 text-purple-300 border border-purple-500/30">Coming Soon</span>}
                  </div>
                  <h3 className="mt-5 text-lg font-semibold">{p.title}</h3>
                  <p className="mt-2 text-sm text-slate-400">{p.desc}</p>
                  {!p.soon && (
                    <span className="mt-5 inline-flex items-center gap-1.5 text-sm text-blue-400 group-hover:gap-2.5 transition-all">Sign in <Icon d={P.arrow} className="w-4 h-4" /></span>
                  )}
                </>
              );
              return p.soon ? (
                <div key={p.title} className={card + ' opacity-75'}>{inner}</div>
              ) : (
                <a key={p.title} href="/login" className={card + ' block'}>{inner}</a>
              );
            })}
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="px-4 sm:px-6 py-16 sm:py-20 scroll-mt-16">
        <div className="max-w-5xl mx-auto">
          <div className="text-center max-w-2xl mx-auto">
            <p className="text-sm font-semibold text-purple-400 uppercase tracking-widest">How it works</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold">Up and running in three simple steps</h2>
          </div>
          <div className="relative mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="hidden md:block absolute top-9 left-[16%] right-[16%] h-px bg-gradient-to-r from-blue-500/50 via-purple-500/50 to-blue-500/50" />
            {STEPS.map((s) => (
              <div key={s.n} className="relative text-center">
                <div className="relative mx-auto w-[4.5rem] h-[4.5rem] rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-2xl font-bold shadow-lg shadow-blue-500/30">{s.n}</div>
                <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-400 max-w-xs mx-auto">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="px-4 sm:px-6 py-16 sm:py-20 scroll-mt-16">
        <div className="max-w-3xl mx-auto">
          <div className="text-center">
            <p className="text-sm font-semibold text-blue-400 uppercase tracking-widest">FAQ</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold">Common questions</h2>
          </div>
          <div className="mt-10 space-y-3">
            {FAQ.map((f, i) => (
              <div key={f.q} className="rounded-xl border border-white/10 bg-white/[0.03]">
                <button onClick={() => setOpenFaq(openFaq === i ? null : i)} className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left">
                  <span className="font-medium">{f.q}</span>
                  <Icon d={P.down} className={'w-5 h-5 text-slate-400 shrink-0 transition-transform ' + (openFaq === i ? 'rotate-180' : '')} />
                </button>
                {openFaq === i && <p className="px-6 pb-5 text-sm text-slate-400">{f.a}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-6 py-10">
        <div className="relative max-w-5xl mx-auto rounded-3xl overflow-hidden border border-white/10 bg-gradient-to-r from-blue-600/30 to-purple-600/30 px-5 sm:px-8 py-12 sm:py-14 text-center">
          <div className="absolute -top-20 left-1/4 w-72 h-72 rounded-full bg-blue-500/30 blur-[100px]" />
          <div className="absolute -bottom-20 right-1/4 w-72 h-72 rounded-full bg-purple-500/30 blur-[100px]" />
          <div className="relative">
            <h2 className="text-3xl sm:text-4xl font-bold">Ready to bring your IT operations together?</h2>
            <p className="mt-3 text-slate-300">Start your free trial and see how simple it can be.</p>
            <a href="#contact" className="mt-8 inline-flex items-center gap-2 px-8 py-3.5 rounded-lg bg-white text-slate-900 font-semibold hover:bg-slate-100 transition-colors">
              Start Free Trial <Icon d={P.arrow} className="w-4 h-4" />
            </a>
          </div>
        </div>
      </section>

      {/* CONTACT */}
      <section id="contact" className="px-4 sm:px-6 py-16 sm:py-20 scroll-mt-16">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
            <p className="text-sm font-semibold text-purple-400 uppercase tracking-widest">Contact</p>
            <h2 className="mt-3 text-3xl sm:text-4xl font-bold">Get in touch</h2>
            <p className="mt-4 text-slate-400">Have a question or want to start your free trial? Send us a message and we will get back to you.</p>
            <div className="mt-8 space-y-5">
              <div className="flex items-center gap-4"><div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center"><Icon d={P.building} className="w-5 h-5" /></div><span>{COMPANY}</span></div>
              <div className="flex items-center gap-4"><div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center"><Icon d={P.mail} className="w-5 h-5" /></div><a href={'mailto:' + EMAIL} className="hover:text-blue-400">{EMAIL}</a></div>
              <div className="flex items-center gap-4"><div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center"><Icon d={P.phone} className="w-5 h-5" /></div><a href={WHATSAPP} target="_blank" rel="noopener noreferrer" className="hover:text-blue-400">{PHONE}</a></div>
              <div className="flex items-center gap-4"><div className="w-11 h-11 rounded-xl bg-blue-500/15 text-blue-400 flex items-center justify-center"><Icon d={P.pin} className="w-5 h-5" /></div><span>{ADDRESS}</span></div>
            </div>
            <div className="mt-8 flex gap-3">
              {SOCIALS.map((s) => (
                <a key={s.name} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.name} className="w-11 h-11 rounded-xl border border-white/10 flex items-center justify-center text-slate-400 hover:text-white hover:border-blue-500 transition-colors">
                  <Icon d={s.d} className="w-5 h-5" />
                </a>
              ))}
            </div>
          </div>

          <form onSubmit={handleInquiry} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-8 space-y-5">
            <div>
              <label className="block text-sm text-slate-300 mb-2">Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required className="w-full px-4 py-3 rounded-lg bg-[#030712] border border-white/10 focus:outline-none focus:border-blue-500" placeholder="Your name" />
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-2">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="w-full px-4 py-3 rounded-lg bg-[#030712] border border-white/10 focus:outline-none focus:border-blue-500" placeholder="you@company.com" />
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-2">Message</label>
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} required rows={4} className="w-full px-4 py-3 rounded-lg bg-[#030712] border border-white/10 focus:outline-none focus:border-blue-500" placeholder="How can we help?" />
            </div>
            <button type="submit" className="w-full py-3 rounded-lg bg-blue-500 hover:bg-blue-400 font-semibold transition-colors">Send Inquiry</button>
            {sent && <p className="text-sm text-green-400 text-center">Your email app has opened. Press send there to complete your inquiry.</p>}
          </form>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="border-t border-white/5 px-6 py-10">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <a href="/" className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center font-bold text-white">T</span>
            <span className={'text-base font-bold ' + grad}>{COMPANY}</span>
          </a>
          <span>&copy; {new Date().getFullYear()} {COMPANY}. All rights reserved.</span>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-white transition-colors">Terms of Service</a>
            <a href="#contact" className="hover:text-white transition-colors">Contact</a>
          </div>
        </div>
      </footer>

      {/* FLOATING WHATSAPP */}
      <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-green-500 hover:bg-green-400 flex items-center justify-center shadow-lg shadow-green-500/30 transition-colors">
        <Icon d={P.chat} className="w-7 h-7 text-white" />
      </a>
    </div>
  );
}