/**
 * @file client/src/pages/LoginPage.jsx
 * @description Authentication view supporting both Sign In and Citizen/Reporter
 * Registration, plus one-click demo account quick-fill buttons for hackathon
 * role testing.
 */

import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, KeyRound, ShieldAlert, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../services/api';
import { DEMO_ACCOUNTS } from '../utils/constants';
import { getDefaultRouteForRole } from '../components/ProtectedRoute';

/**
 * Render the Login / Register page.
 *
 * @returns {JSX.Element} Auth screen.
 */
export default function LoginPage() {
  const { user, login, register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const authedUser =
        mode === 'login'
          ? await login(email, password)
          : await register({ name, email, password });

      addToast(`Signed in as ${authedUser.name}`, 'success');
      navigate(getDefaultRouteForRole(authedUser.role), { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoFill = (account) => {
    setMode('login');
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-10">
      <div className="grid w-full max-w-5xl gap-8 lg:grid-cols-2 items-center">
        {/* Brand & Mission Summary */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-3 rounded-2xl border border-orange-500/30 bg-orange-500/10 px-4 py-2">
            <ShieldAlert className="h-5 w-5 text-orange-400" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-widest text-orange-300">
              NYC Emergency Operations Command
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
            Operation: <span className="text-orange-400">Save New York</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Centralized emergency incident intake, automated multi-factor triage
            scoring, conflict-free unit dispatch, and live field resolution across
            all five boroughs.
          </p>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Hackathon Demo Accounts (Click to Autofill)
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => handleDemoFill(acc)}
                  className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-left transition hover:border-orange-500/60 hover:bg-slate-900"
                >
                  <p className="text-xs font-bold text-orange-400">{acc.label}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-200">{acc.email}</p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">
                    {acc.roleHint}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Auth Form Card */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8 shadow-2xl">
          <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login'
                  ? 'bg-orange-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register'
                  ? 'bg-orange-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Register Reporter
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-500/50 bg-red-500/10 p-3 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{error}</span>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="coordinator@ny.gov"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-orange-400 disabled:opacity-60"
            >
              {mode === 'login' ? (
                <>
                  <KeyRound className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Signing in...' : 'Access Command Platform'}
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {submitting ? 'Creating account...' : 'Create Reporter Account'}
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
