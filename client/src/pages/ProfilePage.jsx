import React, { useEffect, useState } from 'react';
import { Save, UserCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { formatDisplayDate } from '../utils/dateUtils.js';
import StatusBadge from '../components/StatusBadge.jsx';

const PHONE_HTML_PATTERN = '[+\\d][\\d\\s\\(\\)\\-]{6,18}\\d';

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { notify } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
    }
  }, [user]);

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
    setSaving(true);
    try {
      await updateProfile({ name: name.trim(), phone: phone.trim() });
      notify('Personal profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-8 col-lg-6">
          <div className="hp-card p-4 p-md-5">
            <div className="d-flex align-items-center gap-3 mb-4">
              <div
                className="p-3 rounded-circle"
                style={{ backgroundColor: 'var(--hp-gold-soft)', color: 'var(--hp-navy)' }}
              >
                <UserCircle size={32} aria-hidden="true" />
              </div>
              <div>
                <h1 className="h2 font-display fw-bold mb-0">Personal Profile</h1>
                <div className="d-flex align-items-center gap-2 mt-1">
                  <span className="small text-muted">Member since {formatDisplayDate(user?.createdAt)}</span>
                  <StatusBadge status={user?.accountStatus || 'ACTIVE'} />
                </div>
              </div>
            </div>

            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className={submitted ? 'hp-form-submitted' : ''} noValidate>
              <div className="hp-field">
                <label htmlFor="prof-name">Full Name</label>
                <input
                  id="prof-name"
                  name="name"
                  type="text"
                  className="hp-input"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <div className="hp-error-msg">
                  <span role="img" aria-label="Error">❌</span> Name must be at least 2 characters.
                </div>
              </div>

              <div className="hp-field">
                <label htmlFor="prof-email">Email Address</label>
                <input
                  id="prof-email"
                  type="email"
                  className="hp-input bg-light"
                  value={user?.email || ''}
                  disabled
                />
                <span className="hp-hint">Email address serves as your login identifier.</span>
              </div>

              <div className="hp-field">
                <label htmlFor="prof-phone">Phone Number</label>
                <input
                  id="prof-phone"
                  name="phone"
                  type="tel"
                  className="hp-input"
                  autoComplete="tel"
                  pattern={PHONE_HTML_PATTERN}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
                <div className="hp-error-msg">
                  <span role="img" aria-label="Error">❌</span> Enter a valid phone number.
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="btn btn-hp-primary d-inline-flex align-items-center gap-2"
              >
                <Save size={18} aria-hidden="true" />
                <span>{saving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
