import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import Notification from '../components/Notification';
import LoadingSpinner from '../components/LoadingSpinner';
import PasswordField from '../components/PasswordField';
import { resetPwd } from '../api/auth';
import { validateStrongPassword } from '../utils/validation';

export default function ResetPassword() {
  const navigate    = useNavigate();
  const location    = useLocation();
  const email       = location.state?.email || sessionStorage.getItem('nexus_reset_email') || '';
  const reset_token = location.state?.reset_token || sessionStorage.getItem('nexus_reset_token') || '';
  const [form, setForm]       = useState({ password: '', confirm_password: '' });
  const [errors, setErrors]   = useState({});
  const [loading, setLoading] = useState(false);
  const [notif, setNotif]     = useState({ type: '', message: '' });
  const navTimerRef           = useRef(null);

  useEffect(() => {
    if (!email || !reset_token) {
      navigate('/forgot-password', { replace: true });
      return;
    }
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, [email, reset_token, navigate]);

  if (!email || !reset_token) return null;

  function set(field) { return e => setForm(f => ({ ...f, [field]: e.target.value })); }

  function validate() {
    const e = {};
    const pwErr = validateStrongPassword(form.password);
    if (pwErr) e.password = pwErr;
    if (form.confirm_password !== form.password) e.confirm_password = 'Passwords do not match.';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    try {
      const { data } = await resetPwd({
        email,
        reset_token,
        password: form.password,
        confirm_password: form.confirm_password
      });
      if (data.success) {
        sessionStorage.removeItem('nexus_reset_email');
        sessionStorage.removeItem('nexus_reset_token');
        setNotif({ type: 'success', message: 'Password reset! Redirecting to sign in…' });
        navTimerRef.current = setTimeout(() => navigate('/signin'), 1600);
      }
    } catch (err) {
      setNotif({ type: 'error', message: err.response?.data?.message || 'Reset failed. Please try again.' });
    } finally { setLoading(false); }
  }

  return (
    <AuthLayout title="New password" subtitle="Choose a strong new password for your account.">
      <Notification {...notif} onClose={() => setNotif({ type: '', message: '' })} />
      <form onSubmit={handleSubmit} noValidate>
        <PasswordField
          id="password"
          label="New Password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
          showStrength
        />
        <PasswordField
          id="confirm_password"
          label="Confirm Password"
          placeholder="Repeat password"
          value={form.confirm_password}
          onChange={set('confirm_password')}
          error={errors.confirm_password}
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <LoadingSpinner size="sm" /> : 'Reset Password'}
        </button>
      </form>
      <div className="auth-footer">
        <Link to="/signin" className="auth-link">← Back to sign in</Link>
      </div>
    </AuthLayout>
  );
}
