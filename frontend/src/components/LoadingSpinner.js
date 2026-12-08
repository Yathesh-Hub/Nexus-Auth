import React from 'react';
import './LoadingSpinner.css';

export default function LoadingSpinner({ fullScreen, size = 'md' }) {
  if (fullScreen) {
    return (
      <div className="spinner-fullscreen">
        <div className="spinner-ring" />
        <p className="spinner-label">Loading…</p>
      </div>
    );
  }
  return <div className={`spinner-ring spinner-${size}`} />;
}
