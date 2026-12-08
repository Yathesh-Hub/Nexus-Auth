import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { updateProfile, changePassword } from '../api/auth';
import Notification from '../components/Notification';
import LoadingSpinner from '../components/LoadingSpinner';
import PasswordField from '../components/PasswordField';
import { validateStrongPassword } from '../utils/validation';
import './Dashboard.css';

export default function Dashboard() {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName]       = useState(user?.full_name || '');
  const [nameError, setNameError]     = useState('');
  const [savingName, setSavingName]   = useState(false);

  const [pwForm, setPwForm]           = useState({ current_password: '', new_password: '', confirm_password: '' });
  const [pwErrors, setPwErrors]       = useState({});
  const [savingPw, setSavingPw]       = useState(false);

  const [notif, setNotif]             = useState({ type: '', message: '' });

  useEffect(() => {
    setFullName(user?.full_name || '');
  }, [user?.full_name]);

  async function handleLogout() {
    await logout();
    navigate('/signin');
  }

  async function handleProfileSubmit(e) {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      setNameError('Full name must be 2–100 characters.');
      return;
    }
    setNameError('');
    setSavingName(true);
    try {
      const { data } = await updateProfile({ full_name: trimmed });
      if (data.success) {
        setUser(data.user);
        setNotif({ type: 'success', message: data.message || 'Profile updated.' });
      }
    } catch (err) {
      setNotif({ type: 'error', message: err.response?.data?.message || 'Could not update profile.' });
    } finally {
      setSavingName(false);
    }
  }

  function setPwField(field) {
    return e => setPwForm(f => ({ ...f, [field]: e.target.value }));
  }

  async function handlePasswordSubmit(e) {
    e.preventDefault();
    const errs = {};
    if (!pwForm.current_password) errs.current_password = 'Current password is required.';
    const pwErr = validateStrongPassword(pwForm.new_password);
    if (pwErr) errs.new_password = pwErr;
    if (pwForm.confirm_password !== pwForm.new_password) {
      errs.confirm_password = 'Passwords do not match.';
    }
    setPwErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingPw(true);
    try {
      const { data } = await changePassword(pwForm);
      if (data.success) {
        setPwForm({ current_password: '', new_password: '', confirm_password: '' });
        setNotif({ type: 'success', message: data.message || 'Password updated successfully.' });
      }
    } catch (err) {
      setNotif({ type: 'error', message: err.response?.data?.message || 'Could not update password.' });
    } finally {
      setSavingPw(false);
    }
  }

  const initials = user?.full_name
    ? user.full_name.split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  const joinDate = user?.created_at
    ? new Date(user.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : 'Just now';

  return (
    <div className="dash-bg">
      <div className="dash-orb dash-orb1" />
      <div className="dash-orb dash-orb2" />
      <Notification {...notif} onClose={() => setNotif({ type: '', message: '' })} />

      {/* Nav */}
      <header className="dash-nav">
        <div className="dash-brand">
          <div className="dash-brand-icon">⬡</div>
          <span>NEXUS</span>
        </div>
        <button className="dash-logout-btn" onClick={handleLogout}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          Sign Out
        </button>
      </header>

      {/* Content */}
      <main className="dash-main">
        {/* Welcome card */}
        <div className="dash-welcome">
          <div className="dash-avatar">{initials}</div>
          <div className="dash-welcome-text">
            <h1>Welcome back, <span className="gradient-text">{user?.full_name?.split(' ')[0]}</span> 👋</h1>
            <p>You are authenticated and your session is active.</p>
          </div>
        </div>

        {/* Info grid */}
        <div className="dash-grid">
          <div className="dash-card">
            <div className="dash-card-label">Full Name</div>
            <div className="dash-card-value">{user?.full_name}</div>
          </div>
          <div className="dash-card">
            <div className="dash-card-label">Email Address</div>
            <div className="dash-card-value">{user?.email}</div>
          </div>
          <div className="dash-card">
            <div className="dash-card-label">Member Since</div>
            <div className="dash-card-value">{joinDate}</div>
          </div>
        </div>

        {/* Account settings */}
        <div className="dash-settings-grid">
          <section className="dash-panel">
            <h2 className="dash-panel-title">Profile Settings</h2>
            <p className="dash-panel-sub">Update your display name across your Nexus Auth account.</p>
            <form onSubmit={handleProfileSubmit} noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="dash_full_name">Full Name</label>
                <input
                  id="dash_full_name"
                  className={`form-input${nameError ? ' error' : ''}`}
                  type="text"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  autoComplete="name"
                />
                {nameError && <span className="field-error">{nameError}</span>}
              </div>
              <button type="submit" className="btn btn-primary" disabled={savingName}>
                {savingName ? <LoadingSpinner size="sm" /> : 'Save Name'}
              </button>
            </form>
          </section>

          <section className="dash-panel">
            <h2 className="dash-panel-title">Change Password</h2>
            <p className="dash-panel-sub">Keep your account secure with a strong password.</p>
            <form onSubmit={handlePasswordSubmit} noValidate>
              <PasswordField
                id="current_password"
                label="Current Password"
                placeholder="Current password"
                autoComplete="current-password"
                value={pwForm.current_password}
                onChange={setPwField('current_password')}
                error={pwErrors.current_password}
              />
              <PasswordField
                id="new_password"
                label="New Password"
                value={pwForm.new_password}
                onChange={setPwField('new_password')}
                error={pwErrors.new_password}
                showStrength
              />
              <PasswordField
                id="confirm_new_password"
                label="Confirm New Password"
                placeholder="Repeat new password"
                value={pwForm.confirm_password}
                onChange={setPwField('confirm_password')}
                error={pwErrors.confirm_password}
              />
              <button type="submit" className="btn btn-primary" disabled={savingPw}>
                {savingPw ? <LoadingSpinner size="sm" /> : 'Update Password'}
              </button>
            </form>
          </section>
        </div>

        {/* Status badge */}
        <div className="dash-status">
          <div className="dash-status-dot" />
          <span>Session active · Protected by Nexus Auth</span>
        </div>
      </main>
    </div>
  );
}
