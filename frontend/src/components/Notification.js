import React, { useEffect, useRef } from 'react';
import './Notification.css';

export default function Notification({ type, message, onClose }) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => onCloseRef.current?.(), 5000);
    return () => clearTimeout(t);
  }, [message]);

  if (!message) return null;

  return (
    <div className={`notif notif-${type}`} role="alert">
      <span className="notif-icon">{type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span>
      <span className="notif-text">{message}</span>
      <button className="notif-close" onClick={onClose} aria-label="Close">×</button>
    </div>
  );
}
