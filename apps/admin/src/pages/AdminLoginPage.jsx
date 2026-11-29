import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, ArrowLeft } from 'lucide-react';
import { api } from '@cafe/shared/services/api.js';
import { useSessionStore } from '@cafe/shared/store/useSessionStore.js';
import { useToast } from '@cafe/shared/components/ui/ToastProvider.jsx';
import { USER_APP_URL } from '@cafe/shared/lib/appUrls.js';
import { LoadingSpinner } from '../components/LoadingSpinner.jsx';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const { setAdminAuth } = useSessionStore();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your staff email and password.');
      return;
    }
    try {
      setLoading(true);
      setError('');
      const res = await api.loginAdmin(email.trim(), password);
      setAdminAuth(res.token, { staff_name: res.staff_name, role: res.role });
      showToast(`Signed in as ${res.staff_name}`);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FAFAF8] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white border border-[#E7E5E0] rounded-2xl p-6 space-y-5 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/apna-tea-logo_dfdb7a1b.svg"
              alt="ApnaTea"
              className="w-10 h-10 rounded-full object-contain shrink-0"
            />
            <div>
              <h1 className="text-base font-bold text-[#1C1917] leading-tight">Staff &amp; Admin</h1>
              <p className="text-xs text-[#6B6661]">ApnaTea Operations</p>
            </div>
          </div>
          <a
            href={`${USER_APP_URL}/`}
            className="text-xs text-[#6B6661] hover:text-[#1C1917] inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </a>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="staff-email" className="block text-xs font-medium text-[#1C1917] mb-1">
              Staff Email
            </label>
            <input
              id="staff-email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="staff@example.com"
              className="w-full h-11 px-3.5 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] text-sm text-[#1C1917] focus:outline-none focus:border-[#1B4D3E]"
            />
          </div>

          <div>
            <label htmlFor="staff-password" className="block text-xs font-medium text-[#1C1917] mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6B6661] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="staff-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="Enter your password"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#E7E5E0] bg-[#FAFAF8] text-sm text-[#1C1917] focus:outline-none focus:border-[#1B4D3E]"
              />
            </div>
          </div>

          {error && <p className="text-xs text-[#B91C1C] font-medium">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            aria-busy={loading}
            className="w-full min-h-[44px] rounded-xl bg-[#1B4D3E] hover:bg-[#143A2E] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {loading ? <span className="inline-flex items-center gap-2"><LoadingSpinner /> Signing in...</span> : 'Sign In to Dashboard'}
          </button>
        </form>

        <p className="text-[11px] text-[#6B6661]">
          Staff accounts are created by the café administrator in Supabase; public sign-up is disabled.
        </p>
      </div>
    </div>
  );
}
