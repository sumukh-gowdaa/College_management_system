import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [demoInfo, setDemoInfo] = useState({ accounts: [], demoPasswordHint: '', demoNotice: '' });
  const [demoLoading, setDemoLoading] = useState(true);
  const [demoUnavailable, setDemoUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/auth/demo-accounts')
      .then((res) => {
        if (!active) return;
        const accounts = Array.isArray(res?.accounts) ? res.accounts : [];
        setDemoInfo({
          accounts,
          demoPasswordHint: res?.demoPasswordHint || '',
          demoNotice: res?.demoNotice || '',
        });
        setDemoUnavailable(accounts.length === 0);
      })
      .catch(() => {
        if (!active) return;
        setDemoInfo({ accounts: [], demoPasswordHint: '', demoNotice: '' });
        setDemoUnavailable(true);
      })
      .finally(() => {
        if (active) setDemoLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const nextFieldErrors = { email: '', password: '' };
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextFieldErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextFieldErrors.email = 'Enter a valid email address.';
    }
    if (!password) {
      nextFieldErrors.password = 'Password is required.';
    }
    setFieldErrors(nextFieldErrors);
    if (nextFieldErrors.email || nextFieldErrors.password) return;

    setSubmitting(true);
    try {
      const user = await login(trimmedEmail, password);
      toast.success(`Welcome back, ${user.full_name}!`);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const demoAccounts = demoInfo?.accounts ?? [];

  const applyDemo = (acct) => {
    setEmail(acct.email);
    setPassword(acct.demoPassword || demoInfo?.demoPasswordHint || '');
    setFieldErrors({ email: '', password: '' });
    setError('');
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left Brand Panel */}
      <div className="relative lg:w-[46%] bg-gradient-to-br from-brand-950 via-brand-900 to-indigo-800 text-white p-8 sm:p-12 flex flex-col justify-between overflow-hidden">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-brand-400/20 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">CampusSphere</h1>
            <p className="text-xs text-brand-200">Unified College Management Platform</p>
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 space-y-5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-100 ring-1 ring-white/15">
            <ShieldCheck className="h-3.5 w-3.5" />
            Role-Based Access Control (4 Roles)
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Academic operations, attendance, fees & analytics in one workspace.
          </h2>
          <p className="text-sm sm:text-base text-brand-100/85 max-w-md leading-relaxed">
            Built for Administrators, Department Coordinators, Faculty, and Students with real-time
            subject attendance alerts, assignment workflows, and a Gemini-ready AI assistant.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-3 pt-6 border-t border-white/10 text-xs">
          <div>
            <p className="text-lg font-bold text-white">75%</p>
            <p className="text-brand-200">Attendance Alerts</p>
          </div>
          <div>
            <p className="text-lg font-bold text-white">RBAC</p>
            <p className="text-brand-200">Strict API Scoping</p>
          </div>
          <div>
            <p className="text-lg font-bold text-white">AI Ready</p>
            <p className="text-brand-200">Gemini Assistant</p>
          </div>
        </div>
      </div>

      {/* Right Sign-in + Seeded Demo Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign in</h2>
            <p className="mt-1 text-sm text-slate-500">
              Access your CampusSphere dashboard using your institutional email.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
            noValidate
          >
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
                  }}
                  placeholder="you@vanguard-edu.example"
                  className={`w-full rounded-xl border bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
                    fieldErrors.email
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-brand-500 focus:ring-brand-500/20'
                  }`}
                  aria-invalid={Boolean(fieldErrors.email)}
                  required
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
                  }}
                  placeholder="Enter your password"
                  className={`w-full rounded-xl border bg-slate-50 pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 ${
                    fieldErrors.password
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:border-brand-500 focus:ring-brand-500/20'
                  }`}
                  aria-invalid={Boolean(fieldErrors.password)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p className="mt-1 text-xs font-medium text-rose-600">{fieldErrors.password}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 disabled:opacity-60 transition-colors"
            >
              {submitting ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  Signing in...
                </>
              ) : (
                <>
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Seeded Demo Login Panel */}
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-brand-800">
                  Demo Accounts (Fictional Data)
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Click any account to autofill its bcrypt-hashed synthetic demo password.
                </p>
              </div>
            </div>

            {demoLoading ? (
              <p className="text-xs text-slate-500 py-2">Loading demo accounts...</p>
            ) : demoAccounts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {demoAccounts.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => applyDemo(acct)}
                    className="text-left rounded-xl border border-white bg-white px-3 py-2.5 shadow-sm hover:border-brand-300 hover:shadow transition-all group"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 group-hover:text-brand-700">
                        {acct.label}
                      </span>
                      <span className="text-[10px] font-medium text-brand-600">Fill</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{acct.email}</p>
                    <p className="text-[10px] text-slate-400 truncate">{acct.hint}</p>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                {demoUnavailable
                  ? 'Demo accounts could not be loaded yet — the backend API may be waking up. You can still sign in manually or refresh in a moment.'
                  : 'No demo accounts available.'}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
