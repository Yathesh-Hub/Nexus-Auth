import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import Notification from '../components/Notification';
import LoadingSpinner from '../components/LoadingSpinner';
import { forgotPwd } from '../api/auth';
import { isValidEmail } from '../utils/validation';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail]     = useState('');
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);
  const [notif, setNotif]     = useState({ type: '', message: '' });
  const navTimerRef           = useRef(null);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError('Enter a valid email address.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { data } = await forgotPwd({ email: trimmedEmail });
      if (data.success) {
        sessionStorage.setItem('nexus_reset_email', trimmedEmail);
        sessionStorage.removeItem('nexus_reset_token');
        setNotif({ type: 'success', message: data.message });
        navTimerRef.current = setTimeout(() => {
          navigate('/verify-otp', { state: { email: trimmedEmail } });
        }, 1200);
      }
    } catch (err) {
      setNotif({ type: 'error', message: err.response?.data?.message || 'Request failed. Please try again.' });
    } finally { setLoading(false); }
  }

  return (
    <AuthLayout title="Reset password" subtitle="Enter your email and we'll send a verification code.">
      <Notification {...notif} onClose={() => setNotif({ type: '', message: '' })} />
      <form onSubmit={handleSubmit} noValidate>
        <div className="form-group">
          <label className="form-label" htmlFor="email">Email Address</label>
          <input id="email" className={`form-input${error ? ' error' : ''}`}
            type="email" value={email}
            onChange={e => setEmail(e.target.value)} autoComplete="email" />
          {error && <span className="field-error">{error}</span>}
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <LoadingSpinner size="sm" /> : 'Send Verification Code'}
        </button>
      </form>
      <div className="auth-footer">
        <Link to="/signin" className="auth-link">← Back to sign in</Link>
      </div>
    </AuthLayout>
  );
}
