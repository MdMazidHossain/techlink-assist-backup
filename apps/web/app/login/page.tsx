'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        const msg = data.message || 'Login failed';
        if (msg === 'Invalid credentials') {
          throw new Error('Incorrect email or password. Please try again.');
        }
        if (msg === 'Account is not active') {
          throw new Error('Your account is not active. Please contact your administrator.');
        }
        throw new Error(msg);
      }

      localStorage.setItem('token', data.accessToken);
      localStorage.setItem('userRole', data.user.role);
      localStorage.setItem('userEmail', data.user.email);

      const role = data.user.role;
      if (role === 'SUPER_ADMIN') {
        window.location.href = '/superadmin';
      } else if (role === 'COMPANY_ADMIN') {
        window.location.href = '/company';
      } else if (role === 'TECHNICIAN') {
        window.location.href = '/technician';
      } else if (role === 'EMPLOYEE') {
        window.location.href = '/employee';
      } else {
        window.location.href = '/company';
      }
    } catch (err: any) {
      if (err instanceof TypeError) {
        setError('Cannot reach the server. Please check your connection and try again.');
      } else {
        setError(err.message || 'Login failed');
      }
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#030712] flex items-center justify-center p-4 overflow-hidden">
      <div className="absolute top-0 left-1/4 w-96 h-96 rounded-full bg-blue-500/20 blur-[120px]" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 rounded-full bg-purple-500/20 blur-[120px]" />

      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <a href="/" className="inline-flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-blue-500/30">T</span>
            <span className="text-3xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent">TechLink Assist</span>
          </a>
          <p className="text-slate-400 mt-4">Sign in to your account</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white/[0.04] backdrop-blur border border-white/10 rounded-2xl p-8 shadow-2xl">
          {error && (
            <div role="alert" className="flex items-start gap-3 bg-red-500/10 border border-red-500/40 text-red-300 p-3 rounded-lg mb-5 text-sm">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5 shrink-0 mt-0.5"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" strokeLinecap="round" /></svg>
              <span>{error}</span>
            </div>
          )}

          <div className="mb-4">
            <label className="block text-sm font-medium text-slate-300 mb-2">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full px-4 py-3 bg-[#030712] border border-white/10 rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors"
              placeholder="you@company.com"
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm font-medium text-slate-300 mb-2">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full px-4 py-3 bg-[#030712] border border-white/10 rounded-lg text-white focus:outline-none focus:border-blue-500 transition-colors"
              placeholder="Enter your password"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-500 to-purple-500 hover:from-blue-400 hover:to-purple-400 text-white font-semibold py-3 rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-blue-500/20"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}