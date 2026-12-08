import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import Notification from '../components/Notification';
import LoadingSpinner from '../components/LoadingSpinner';
import PasswordField from '../components/PasswordField';
import { signin } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import { isValidEmail } from '../utils/validation';

export default function Signin() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [form, setForm]       = useState({ email: '', password: '' });
  const [errors, setErrors]   = useState({});
  const [loading, setLoading] = useState(false);
  const [notif, setNotif]     = useState({ type: '', message: '' });

  function set(field) { return e => setForm(f => ({ ...f, [field]: e.target.value })); }

  function validate() {
    const e = {};
    if (!isValidEmail(form.email)) e.email = 'Enter a valid email address.';
    if (!form.password) e.password = 'Password is required.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const { data } = await signin({ email: form.email.trim(), password: form.password });
      if (data.success) {
        setUser(data.user);
        navigate('/dashboard');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Sign in failed. Please try again.';
      setNotif({ type: 'error', message: msg });
    } finally { setLoading(false); }
  }

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your Nexus Auth account.">
      <Notification {...notif} onClose={() => setNotif({ type: '', message: '' })} />
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label className="form-label" htmlFor="email">Email Address</label>
          <input id="email" className={`form-input${errors.email ? ' error' : ''}`}
            type="email" value={form.email} onChange={set('email')} autoComplete="email" />
          {errors.email && <span className="field-error">{errors.email}</span>}
        </div>

        <PasswordField
          id="password"
          label="Password"
          value={form.password}
          onChange={set('password')}
          autoComplete="current-password"
          error={errors.password}
          groupStyle={{ marginBottom: 8 }}
        />

        <div style={{ textAlign: 'right', marginBottom: 24 }}>
          <Link to="/forgot-password" className="auth-link" style={{ fontSize: 13 }}>Forgot password?</Link>
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <LoadingSpinner size="sm" /> : 'Sign In'}
        </button>
      </form>

      <div className="auth-footer">
        Don't have an account? <Link to="/signup" className="auth-link">Create one</Link>
      </div>
    </AuthLayout>
  );
}
