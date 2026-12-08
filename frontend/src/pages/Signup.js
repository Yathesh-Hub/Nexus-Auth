import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import Notification from '../components/Notification';
import LoadingSpinner from '../components/LoadingSpinner';
import PasswordField from '../components/PasswordField';
import { signup } from '../api/auth';
import { useAuth } from '../context/AuthContext';
import { isValidEmail, validateStrongPassword } from '../utils/validation';

export default function Signup() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [form, setForm]       = useState({ full_name: '', email: '', password: '', confirm_password: '' });
  const [errors, setErrors]   = useState({});
  const [loading, setLoading] = useState(false);
  const [notif, setNotif]     = useState({ type: '', message: '' });

  function set(field) { return e => setForm(f => ({ ...f, [field]: e.target.value })); }

  function validate() {
    const e = {};
    if (!form.full_name.trim() || form.full_name.trim().length < 2) {
      e.full_name = 'Full name must be at least 2 characters.';
    }
    if (!isValidEmail(form.email)) {
      e.email = 'Enter a valid email address.';
    }
    const pwErr = validateStrongPassword(form.password);
    if (pwErr) e.password = pwErr;
    if (form.confirm_password !== form.password) {
      e.confirm_password = 'Passwords do not match.';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const { data } = await signup({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirm_password: form.confirm_password
      });
      if (data.success) {
        setUser(data.user);
        navigate('/dashboard');
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed. Please try again.';
      setNotif({ type: 'error', message: msg });
    } finally { setLoading(false); }
  }

  return (
    <AuthLayout title="Create account" subtitle="Join Nexus Auth and secure your future.">
      <Notification {...notif} onClose={() => setNotif({ type: '', message: '' })} />
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label className="form-label" htmlFor="full_name">Full Name</label>
          <input id="full_name" className={`form-input${errors.full_name ? ' error' : ''}`}
            type="text" value={form.full_name} onChange={set('full_name')} autoComplete="name" />
          {errors.full_name && <span className="field-error">{errors.full_name}</span>}
        </div>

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
          error={errors.password}
          showStrength
        />

        <PasswordField
          id="confirm_password"
          label="Confirm Password"
          value={form.confirm_password}
          onChange={set('confirm_password')}
          error={errors.confirm_password}
        />

        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <LoadingSpinner size="sm" /> : 'Create Account'}
        </button>
      </form>

      <div className="auth-footer">
        Already have an account? <Link to="/signin" className="auth-link">Sign in</Link>
      </div>
    </AuthLayout>
  );
}
