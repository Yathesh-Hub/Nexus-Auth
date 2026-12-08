import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Landing.css';

export default function Landing() {
  const canvasRef = useRef(null);
  const { user, logout } = useAuth();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let animId;
    const particles = [];

    function resize() {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < 60; i++) {
      particles.push({
        x:   Math.random() * canvas.width,
        y:   Math.random() * canvas.height,
        r:   Math.random() * 2 + 0.5,
        dx:  (Math.random() - 0.5) * 0.4,
        dy:  (Math.random() - 0.5) * 0.4,
        a:   Math.random() * 0.6 + 0.1,
        hue: Math.random() > 0.5 ? 260 : 300
      });
    }

    function draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${p.hue},80%,70%,${p.a})`;
        ctx.fill();
        p.x += p.dx;
        p.y += p.dy;
        if (p.x < 0 || p.x > canvas.width)  p.dx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.dy *= -1;
      });
      animId = requestAnimationFrame(draw);
    }
    draw();
    return () => { cancelAnimationFrame(animId); window.removeEventListener('resize', resize); };
  }, []);

  return (
    <div className="landing">
      <canvas ref={canvasRef} className="landing-canvas" />

      {/* Nav */}
      <nav className="landing-nav">
        <div className="landing-logo">
          <div className="landing-logo-icon">⬡</div>
          <span>NEXUS</span>
        </div>
        <div className="landing-nav-actions">
          {user ? (
            <>
              <Link to="/dashboard" className="nav-btn-primary">Dashboard</Link>
              <button type="button" className="nav-btn-ghost" onClick={logout} style={{ background: 'transparent', cursor: 'pointer' }}>
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/signin" className="nav-btn-ghost">Sign In</Link>
              <Link to="/signup" className="nav-btn-primary">Get Started</Link>
            </>
          )}
        </div>
      </nav>

      {/* Hero */}
      <main className="landing-hero">
        <h1 className="hero-headline">
          Authentication<br />
          <span className="gradient-text">Reimagined.</span>
        </h1>
        <p className="hero-sub">
          A secure, beautifully crafted authentication layer for modern applications.
          JWT sessions, Email OTP recovery, and rate limiting — all in one platform.
        </p>
        <div className="hero-cta">
          {user ? (
            <Link to="/dashboard" className="cta-primary">
              Go to Dashboard
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </Link>
          ) : (
            <>
              <Link to="/signup" className="cta-primary">
                Create Account
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
              </Link>
              <Link to="/signin" className="cta-secondary">Sign In</Link>
            </>
          )}
        </div>
      </main>

      {/* Feature cards */}
      <section className="landing-cards">
        <div className="feature-card">
          <div className="fc-icon" style={{background:'linear-gradient(135deg,#6c3bff,#b558f6)'}}>🔑</div>
          <h3>JWT Auth</h3>
          <p>HttpOnly secure cookies with signed tokens and automatic session management.</p>
        </div>
        <div className="feature-card feature-card-center">
          <div className="fc-icon" style={{background:'linear-gradient(135deg,#b558f6,#ff6b9d)'}}>📧</div>
          <h3>Email OTP</h3>
          <p>Cryptographically secure 6-digit codes sent via Brevo API for password recovery.</p>
        </div>
        <div className="feature-card">
          <div className="fc-icon" style={{background:'linear-gradient(135deg,#ff6b9d,#ffa87d)'}}>🛡</div>
          <h3>Rate Limited</h3>
          <p>Brute-force protection with per-IP rate limiting and automatic attempt lockouts.</p>
        </div>
      </section>

      <footer className="landing-footer">
        <p>© {new Date().getFullYear()} Nexus Auth · Built with React, Node.js &amp; Supabase PostgreSQL</p>
      </footer>
    </div>
  );
}
