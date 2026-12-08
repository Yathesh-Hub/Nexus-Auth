import React, { useState } from 'react';
import { getPasswordStrength } from '../utils/validation';

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
const STRENGTH_CLASSES = ['', 'weak', 'fair', 'good', 'strong'];

export default function PasswordField({
  id,
  label,
  value,
  onChange,
  placeholder = '',
  autoComplete = 'new-password',
  error,
  showStrength = false,
  groupStyle
}) {
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? getPasswordStrength(value) : 0;

  return (
    <div className="form-group" style={groupStyle}>
      <label className="form-label" htmlFor={id}>{label}</label>
      <div className="input-wrap">
        <input
          id={id}
          className={`form-input has-action${error ? ' error' : ''}`}
          type={visible ? 'text' : 'password'}
          placeholder={placeholder || undefined}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
        />
        <button
          type="button"
          className="input-action-btn"
          onClick={() => setVisible(v => !v)}
          aria-label={`Toggle ${label.toLowerCase()} visibility`}
        >
          {visible ? '🙈' : '👁'}
        </button>
      </div>
      {showStrength && value && (
        <>
          <div className="pw-strength">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className={`pw-bar${i <= strength ? ' ' + STRENGTH_CLASSES[strength] : ''}`} />
            ))}
          </div>
          <div className="pw-strength-label">{STRENGTH_LABELS[strength]}</div>
        </>
      )}
      {error && <span className="field-error">{error}</span>}
    </div>
  );
}
