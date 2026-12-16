import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { useAuth } from '../lib/auth';
import { DEMO } from '../lib/config';
import { errorMessage } from '../lib/http';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError('Enter your login ID and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      // Only follow internal paths after login (no open redirect).
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from && from.startsWith('/') && !from.startsWith('//') && from !== '/login' ? from : '/', { replace: true });
    } catch (err) {
      setPassword('');
      setError(errorMessage(err, 'Login failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-bg" aria-hidden="true" />
      <h1 className="login-welcome">
        Welcome to the
        <br />
        Crowd Management System
      </h1>

      <form className="login-card" onSubmit={onSubmit} noValidate>
        <div className="login-card-head">
          <Logo size={30} />
        </div>
        <div className="login-card-body">
          {error && (
            <div className="form-error" role="alert">
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <label className="field">
            <span>
              Log In <b>*</b>
            </span>
            <input
              type="email"
              autoComplete="username"
              placeholder="Enter your email"
              value={email}
              maxLength={254}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={!!error}
              autoFocus
              required
            />
          </label>

          <label className="field">
            <span>
              Password <b>*</b>
            </span>
            <div className="pw-wrap">
              <input
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                maxLength={128}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={!!error}
                required
              />
              <button
                type="button"
                className="eye"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? 'Hide password' : 'Show password'}
                aria-pressed={show}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          <button className="btn-primary" type="submit" disabled={busy}>
            {busy ? (
              <>
                <Loader2 size={17} className="spin" /> Logging in…
              </>
            ) : (
              'Login'
            )}
          </button>

          {DEMO && (
            <p className="demo-hint">
              Preview with sample data · <code>test@test.com</code> / <code>1234567890</code>
            </p>
          )}
        </div>
      </form>
    </div>
  );
}
