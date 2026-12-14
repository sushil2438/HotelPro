import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function AdminLoginPage() {
  const { login } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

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
      const data = await login({ email: email.trim(), password, portal: 'ADMIN' });
      notify(`Welcome, ${data.user.name}`);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.message || 'Administrator authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-7 col-lg-5">
          <div className="hp-card overflow-hidden">
            <div
              className="p-4 text-white"
              style={{
                background: 'linear-gradient(125deg, #0d1621 0%, #1d3550 100%)',
              }}
            >
              <div className="d-flex align-items-center gap-2 text-warning small fw-bold text-uppercase mb-1">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>Restricted Operations Access</span>
              </div>
              <h1 className="h2 font-display mb-1">Admin Login</h1>
              <p className="small text-white-50 mb-0">
                Sign in with an authorized HotelPro Administrator account.
              </p>
            </div>

            <div className="p-4 p-md-5">
              {error && (
                <div className="alert alert-danger" role="alert">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className={submitted ? 'hp-form-submitted' : ''} noValidate>
                <div className="hp-field">
                  <label htmlFor="admin-email">
                    Administrator Email <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="admin-email"
                    name="email"
                    type="email"
                    className="hp-input"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                  <div className="hp-error-msg">
                    <span role="img" aria-label="Error">❌</span> Enter a valid administrator email address.
                  </div>
                </div>

                <div className="hp-field">
                  <label htmlFor="admin-password">
                    Password <span aria-hidden="true">*</span>
                  </label>
                  <div className="hp-input-group">
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      className="hp-input"
                      autoComplete="current-password"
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
                    <span role="img" aria-label="Error">❌</span> Please enter your password.
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn btn-hp-primary w-100 d-inline-flex align-items-center justify-content-center gap-2"
                >
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>{submitting ? 'Verifying Admin...' : 'Access Admin Dashboard'}</span>
                </button>
              </form>

              <p className="small text-center text-muted mt-4 mb-0">
                Looking for guest reservations?{' '}
                <Link to="/login" className="fw-semibold">
                  Customer Login
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
