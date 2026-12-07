import React, { useState } from 'react';
import { LogIn, Shield, UserPlus, X } from 'lucide-react';
import {
  isFirebaseEnabled,
  loginWithAccount,
  registerNewAccount,
  signInWithGoogle,
  type PlayerIdentity
} from '../services/storageAdapter';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (player: PlayerIdentity) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, onAuthenticated }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const player =
        mode === 'register'
          ? await registerNewAccount(username, password, displayName || username)
          : await loginWithAccount(username, password);
      onAuthenticated(player);
      setUsername('');
      setPassword('');
      setDisplayName('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const player = await signInWithGoogle();
      if (player) {
        onAuthenticated(player);
        onClose();
      }
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        setError(
          `Add ${host} under Firebase Console → Authentication → Settings → Authorized domains to enable Google Sign-In on this domain.`
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in popup was closed.');
      } else {
        setError(err?.message || 'Google sign-in failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'var(--ddb-surface)', borderColor: 'var(--ddb-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ backgroundColor: 'var(--ddb-header-bg)', color: 'var(--ddb-header-text)', borderColor: 'var(--ddb-border)' }}
        >
          <div className="flex items-center gap-2 font-display font-bold text-base">
            <Shield className="w-5 h-5 text-[var(--ddb-red)]" />
            Sign In to ForgeBeyond
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 pb-safe space-y-4">
          {/* Primary Google Sign-In Button */}
          {isFirebaseEnabled && (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogle}
                className="w-full py-2.5 px-4 rounded-xl border bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm flex items-center justify-center gap-3 shadow-sm transition disabled:opacity-50 cursor-pointer"
                style={{ borderColor: '#dadce0' }}
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                </svg>
                <span>Continue with Google</span>
              </button>

              <div className="flex items-center gap-2 text-[10px] uppercase font-bold text-[var(--ddb-text-muted)]">
                <div className="flex-1 h-px bg-black/10 dark:bg-white/10" />
                <span>or with username &amp; password</span>
                <div className="flex-1 h-px bg-black/10 dark:bg-white/10" />
              </div>
            </>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-black/5 dark:bg-white/5">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); }}
              className={`py-2 rounded-md text-xs font-bold uppercase cursor-pointer transition ${
                mode === 'login' ? 'bg-[var(--ddb-red)] text-white shadow-sm' : 'text-[var(--ddb-text-muted)]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setError(null); }}
              className={`py-2 rounded-md text-xs font-bold uppercase cursor-pointer transition ${
                mode === 'register' ? 'bg-[var(--ddb-red)] text-white shadow-sm' : 'text-[var(--ddb-text-muted)]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                Username
              </label>
              <input
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. switch540"
                className="w-full px-3 py-2 rounded-lg border bg-transparent text-sm"
                style={{ borderColor: 'var(--ddb-border)' }}
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="block font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                  Display Name (Optional)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="How your name appears on sheets"
                  className="w-full px-3 py-2 rounded-lg border bg-transparent text-sm"
                  style={{ borderColor: 'var(--ddb-border)' }}
                />
              </div>
            )}

            <div>
              <label className="block font-bold uppercase text-[var(--ddb-text-muted)] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full px-3 py-2 rounded-lg border bg-transparent text-sm"
                style={{ borderColor: 'var(--ddb-border)' }}
              />
            </div>

            {error && (
              <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-semibold">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[var(--ddb-red)] hover:bg-[var(--ddb-red-dark)] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {mode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              {loading ? 'Please wait...' : mode === 'register' ? 'Create Account & Sign In' : 'Sign In'}
            </button>
          </form>

          <p className="text-[11px] text-[var(--ddb-text-muted)] text-center">
            Your account and characters are stored securely on the server so you can sign in from any phone or computer.
          </p>
        </div>
      </div>
    </div>
  );
};
