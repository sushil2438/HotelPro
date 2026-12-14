import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldAlert, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

const PASSWORD_PATTERN = '(?=.*\\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\\W_]).{8,}';
const PASSWORD_REGEX = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,}$/;
const PHONE_HTML_PATTERN = '[+\\d][\\d\\s\\(\\)\\-]{6,18}\\d';

export default function RegisterPage() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const confirmRef = useRef(null);

  const [formState, setFormState] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    userType: 'CUSTOMER',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmMismatch, setConfirmMismatch] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => {
    const value = e.target.value;
    setFormState((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'password' || field === 'confirmPassword') {
        const mismatch =
          Boolean(next.confirmPassword) && next.password !== next.confirmPassword;
        setConfirmMismatch(mismatch);
        if (confirmRef.current) {
          confirmRef.current.setCustomValidity(
            mismatch ? 'Passwords must match exactly.' : ''
          );
        }
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitted(true);

    if (confirmRef.current) {
      const mismatch = formState.password !== formState.confirmPassword;
      confirmRef.current.setCustomValidity(
        mismatch ? 'Passwords must match exactly.' : ''
      );
      setConfirmMismatch(mismatch);
    }

    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.querySelector(':invalid')?.focus();
      form.reportValidity();
      return;
    }

    if (!PASSWORD_REGEX.test(formState.password)) {
      setError(
        'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.'
      );
      return;
    }

    if (formState.password !== formState.confirmPassword) {
      setConfirmMismatch(true);
      setError('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: formState.name.trim(),
        email: formState.email.trim(),
        phone: formState.phone.trim(),
        password: formState.password,
        confirmPassword: formState.confirmPassword,
        userType: 'CUSTOMER',
      });
      notify('Registration complete! Welcome to HotelPro.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed. Please verify your details.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8 col-lg-6">
          <div className="hp-card p-4 p-md-5">
            <div className="mb-4">
              <span className="text-uppercase small fw-bold text-warning-emphasis">
                Join HotelPro
              </span>
              <h1 className="h2 font-display fw-bold mb-1">Create Customer Account</h1>
              <p className="small text-muted mb-0">
                Register to search live room availability, reserve stays, and manage bookings.
              </p>
            </div>

            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className={submitted ? 'hp-form-submitted' : ''} noValidate>
              <div className="hp-field">
                <label htmlFor="reg-name">
                  Full Name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="reg-name"
                  name="name"
                  type="text"
                  className="hp-input"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  value={formState.name}
                  onChange={handleChange('name')}
                  required
                />
                <div className="hp-error-msg">
                  <span role="img" aria-label="Error">❌</span> Enter your full name (at least 2 characters).
                </div>
              </div>

              <div className="row">
                <div className="col-md-6">
                  <div className="hp-field">
                    <label htmlFor="reg-email">
                      Email Address <span aria-hidden="true">*</span>
                    </label>
                    <span id="reg-email-hint" className="hp-hint">
                      Format: you@example.com
                    </span>
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      className="hp-input"
                      autoComplete="email"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-describedby="reg-email-hint"
                      value={formState.email}
                      onChange={handleChange('email')}
                      required
                    />
                    <div className="hp-error-msg">
                      <span role="img" aria-label="Error">❌</span> Enter an email address in the format you@example.com.
                    </div>
                  </div>
                </div>

                <div className="col-md-6">
                  <div className="hp-field">
                    <label htmlFor="reg-phone">
                      Phone Number <span aria-hidden="true">*</span>
                    </label>
                    <span id="reg-phone-hint" className="hp-hint">
                      8–20 digits, e.g. +91 9876543210
                    </span>
                    <input
                      id="reg-phone"
                      name="phone"
                      type="tel"
                      className="hp-input"
                      autoComplete="tel"
                      pattern={PHONE_HTML_PATTERN}
                      aria-describedby="reg-phone-hint"
                      value={formState.phone}
                      onChange={handleChange('phone')}
                      required
                    />
                    <div className="hp-error-msg">
                      <span role="img" aria-label="Error">❌</span> Enter a valid phone number (at least 8 digits).
                    </div>
                  </div>
                </div>
              </div>

              <div className="hp-field">
                <label htmlFor="reg-usertype">User Type</label>
                <span id="reg-usertype-hint" className="hp-hint">
                  Public registration creates Customer accounts only.
                </span>
                <select
                  id="reg-usertype"
                  name="userType"
                  className="hp-select bg-light"
                  aria-describedby="reg-usertype-hint"
                  value={formState.userType}
                  disabled
                >
                  <option value="CUSTOMER">Customer (Guest Account)</option>
                </select>
                <small className="text-muted mt-1 d-inline-flex align-items-center gap-1">
                  <ShieldAlert size={14} aria-hidden="true" />
                  Admin accounts are provisioned strictly by existing administrators.
                </small>
              </div>

              <div className="hp-field">
                <label htmlFor="reg-password">
                  Password <span aria-hidden="true">*</span>
                </label>
                <ul id="reg-pw-rules" className="hp-hint ps-3 mb-2">
                  <li>At least 8 characters</li>
                  <li>One uppercase and one lowercase letter</li>
                  <li>One number and one special character (e.g. @, #, !)</li>
                </ul>
                <div className="hp-input-group">
                  <input
                    id="reg-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="hp-input"
                    autoComplete="new-password"
                    minLength={8}
                    pattern={PASSWORD_PATTERN}
                    aria-describedby="reg-pw-rules"
                    value={formState.password}
                    onChange={handleChange('password')}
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
                  <span role="img" aria-label="Error">❌</span> Password must meet all strength requirements listed above.
                </div>
              </div>

              <div className={`hp-field ${confirmMismatch ? 'has-custom-error' : ''}`}>
                <label htmlFor="reg-confirm-password">
                  Confirm Password <span aria-hidden="true">*</span>
                </label>
                <div className="hp-input-group">
                  <input
                    ref={confirmRef}
                    id="reg-confirm-password"
                    name="confirmPassword"
                    type={showConfirm ? 'text' : 'password'}
                    className="hp-input"
                    autoComplete="new-password"
                    minLength={8}
                    aria-invalid={confirmMismatch ? 'true' : 'false'}
                    value={formState.confirmPassword}
                    onChange={handleChange('confirmPassword')}
                    onBlur={() =>
                      setConfirmMismatch(
                        Boolean(formState.confirmPassword) &&
                          formState.password !== formState.confirmPassword
                      )
                    }
                    required
                  />
                  <button
                    type="button"
                    className="hp-pw-toggle"
                    aria-pressed={showConfirm}
                    aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                    onClick={() => setShowConfirm((prev) => !prev)}
                  >
                    {showConfirm ? (
                      <EyeOff size={18} aria-hidden="true" />
                    ) : (
                      <Eye size={18} aria-hidden="true" />
                    )}
                  </button>
                </div>
                <div className="hp-error-msg">
                  <span role="img" aria-label="Error">❌</span> Passwords must match exactly.
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-hp-primary w-100 d-inline-flex align-items-center justify-content-center gap-2"
              >
                <UserPlus size={18} aria-hidden="true" />
                <span>{submitting ? 'Creating Account...' : 'Create Customer Account'}</span>
              </button>
            </form>

            <p className="small text-center mt-4 mb-0">
              Already registered?{' '}
              <Link to="/login" className="fw-semibold">
                Sign in here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
