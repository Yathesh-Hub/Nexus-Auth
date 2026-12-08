import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import Notification from '../components/Notification';
import LoadingSpinner from '../components/LoadingSpinner';
import { verifyOtp, forgotPwd } from '../api/auth';

const RESEND_COOLDOWN_SECONDS = 30;

export default function VerifyOtp() {
  const navigate  = useNavigate();
  const location  = useLocation();
  const email     = location.state?.email || sessionStorage.getItem('nexus_reset_email') || '';
  const [digits, setDigits]     = useState(['', '', '', '', '', '']);
  const [loading, setLoading]   = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [notif, setNotif]       = useState({ type: '', message: '' });
  const inputs      = useRef([]);
  const navTimerRef = useRef(null);

  useEffect(() => {
    if (!email) {
      navigate('/forgot-password', { replace: true });
      return;
    }
    sessionStorage.setItem('nexus_reset_email', email);
    inputs.current[0]?.focus();
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, [email, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  if (!email) return null;

  function handleChange(i, val) {
    if (!/^[0-9]?$/.test(val)) return;
    const next = [...digits];
    next[i] = val;
    setDigits(next);
    if (val && i < 5) inputs.current[i + 1]?.focus();
  }

  function handleKeyDown(i, e) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      inputs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && i > 0) {
      inputs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowRight' && i < 5) {
      inputs.current[i + 1]?.focus();
    }
  }

  function handlePaste(e) {
    e.preventDefault();
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    const next = text.split('').concat(Array(6).fill('')).slice(0, 6);
    setDigits(next);
    const lastFilled = Math.min(text.length, 5);
    inputs.current[lastFilled]?.focus();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const otp = digits.join('');
    if (otp.length !== 6) { setNotif({ type: 'error', message: 'Please enter all 6 digits.' }); return; }
    setLoading(true);
    try {
      const { data } = await verifyOtp({ email, otp });
      if (data.success) {
        sessionStorage.setItem('nexus_reset_token', data.reset_token);
        setNotif({ type: 'success', message: 'Code verified! Redirecting...' });
        navTimerRef.current = setTimeout(() => {
          navigate('/reset-password', { state: { email, reset_token: data.reset_token } });
        }, 1000);
      }
    } catch (err) {
      setNotif({ type: 'error', message: err.response?.data?.message || 'Verification failed.' });
      setDigits(['', '', '', '', '', '']);
      inputs.current[0]?.focus();
    } finally { setLoading(false); }
  }

  async function handleResend() {
    if (cooldown > 0 || resending) return;
    setResending(true);
    try {
      await forgotPwd({ email });
      setNotif({ type: 'success', message: 'A new code has been sent to your email.' });
      setDigits(['', '', '', '', '', '']);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      inputs.current[0]?.focus();
    } catch (err) {
      setNotif({ type: 'error', message: err.response?.data?.message || 'Could not resend. Please try again.' });
    } finally { setResending(false); }
  }

  return (
    <AuthLayout title="Enter code" subtitle={`We sent a 6-digit code to ${email}`}>
      <Notification {...notif} onClose={() => setNotif({ type: '', message: '' })} />
      <form onSubmit={handleSubmit} noValidate>
        <div className="otp-row" onPaste={handlePaste}>
          {digits.map((d, i) => (
            <input key={i} ref={el => { inputs.current[i] = el; }}
              className={`otp-digit${d ? ' filled' : ''}`}
              type="text" inputMode="numeric" maxLength={1}
              value={d} onChange={e => handleChange(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
              aria-label={`Digit ${i + 1}`} />
          ))}
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <LoadingSpinner size="sm" /> : 'Verify Code'}
        </button>
      </form>
      <div className="auth-footer" style={{ marginTop: 20 }}>
        Didn't receive it?{' '}
        <button
          type="button"
          className="auth-link"
          style={{ background: 'none', border: 'none', cursor: cooldown > 0 ? 'not-allowed' : 'pointer', font: 'inherit', padding: 0, opacity: cooldown > 0 ? 0.6 : 1 }}
          onClick={handleResend}
          disabled={resending || cooldown > 0}
        >
          {resending ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
        </button>
      </div>
      <div className="auth-footer" style={{ marginTop: 8 }}>
        <Link to="/forgot-password" className="auth-link">← Back</Link>
      </div>
    </AuthLayout>
  );
}
