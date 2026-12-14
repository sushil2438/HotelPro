import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import ModalDialog from '../components/ModalDialog.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const fromLocation = location.state?.from;
  const from = fromLocation
    ? `${fromLocation.pathname}${fromLocation.search || ''}`
    : null;

  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.querySelector(':invalid')?.focus();
      form.reportValidity();
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const data = await login({ email: email.trim(), password });
      notify(`Welcome back, ${data.user.name}!`);
      if (data.user.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else {
        navigate(from || '/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Unable to log in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-7 col-lg-5">
          <div className="hp-card p-4 p-md-5">
            <div className="mb-4">
              <span className="text-uppercase small fw-bold text-warning-emphasis">
                Guest Portal
              </span>
              <h1 className="h2 font-display fw-bold mb-1">Customer Login</h1>
              <p className="small text-muted mb-0">
                Sign in to manage bookings, complete payments, and browse rooms.
              </p>
            </div>

            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className={submitted ? 'hp-form-submitted' : ''} noValidate>
              <div className="hp-field">
                <label htmlFor="login-email">
                  Email Address <span aria-hidden="true">*</span>
                </label>
                <span id="login-email-hint" className="hp-hint">
                  Format: you@example.com
                </span>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  className="hp-input"
                  autoComplete="email"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="next"
                  aria-describedby="login-email-hint"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <div className="hp-error-msg">
                  <span role="img" aria-label="Error">❌</span> Enter a valid email address.
                </div>
              </div>

              <div className="hp-field">
                <label htmlFor="login-password">
                  Password <span aria-hidden="true">*</span>
                </label>
                <div className="hp-input-group">
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="hp-input"
                    autoComplete="current-password"
                    enterKeyHint="done"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="hp-pw-toggle"
                    aria-pressed={showPassword}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? (
                      <EyeOff size={18} aria-hidden="true" />
                    ) : (
                      <Eye size={18} aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div className="hp-error-msg">
                  <span role="img" aria-label="Error">❌</span> Please enter your password (minimum 8 characters).
                </div>
              </div>

              <div className="d-flex justify-content-end mb-3">
                <button
                  type="button"
                  className="btn btn-link btn-sm p-0 text-decoration-none"
                  onClick={() => setForgotOpen(true)}
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-hp-primary w-100 d-inline-flex align-items-center justify-content-center gap-2"
              >
                <LogIn size={18} aria-hidden="true" />
                <span>{submitting ? 'Signing in...' : 'Login'}</span>
              </button>
            </form>

            <hr className="my-4" />

            <div className="d-flex flex-column gap-2 small text-center">
              <span>
                New to HotelPro?{' '}
                <Link to="/register" className="fw-semibold">
                  Create a Customer Account
                </Link>
              </span>
              <span className="text-muted">
                Hotel Administrator?{' '}
                <Link to="/admin/login" className="fw-semibold">
                  Sign in via Admin Console
                </Link>
              </span>
            </div>
          </div>
        </div>
      </div>

      <ModalDialog
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password Recovery Policy"
        footer={
          <button
            type="button"
            className="btn btn-hp-primary"
            autoFocus
            onClick={() => setForgotOpen(false)}
          >
            Got it
          </button>
        }
      >
        <div className="d-flex align-items-start gap-3">
          <KeyRound size={24} className="text-warning-emphasis flex-shrink-0 mt-1" aria-hidden="true" />
          <div>
            <p className="mb-2">
              Self-service email password reset via time-limited tokenized links (SMTP / transactional
              email integration) is documented as a scheduled Phase-2 enhancement for HotelPro.
            </p>
            <p className="small text-muted mb-0">
              For academic evaluation or local assistance, please contact the HotelPro Administrator
              or register a new guest account.
            </p>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
