'use strict';

const RESEND_API_URL = 'https://api.resend.com/emails';
const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GMAIL_SEND_URL = 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send';

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isConfiguredValue(val) {
  if (!val) return false;
  const v = String(val).trim();
  if (!v) return false;
  return !(
    v.includes('YOUR_') ||
    v.includes('your_') ||
    v.includes('your-verified-sender') ||
    v.includes('xxxx') ||
    v.includes('yourdomain.com')
  );
}

function resolveProvider() {
  const explicit = (process.env.EMAIL_PROVIDER || '').trim().toLowerCase();
  if (explicit) return explicit;

  if (isConfiguredValue(process.env.BREVO_API_KEY)) return 'brevo';
  if (
    isConfiguredValue(process.env.GOOGLE_CLIENT_ID) &&
    isConfiguredValue(process.env.GOOGLE_CLIENT_SECRET) &&
    isConfiguredValue(process.env.GOOGLE_REFRESH_TOKEN)
  ) {
    return 'gmail';
  }
  if (isConfiguredValue(process.env.RESEND_API_KEY)) return 'resend';
  return null;
}

async function postJson(url, { headers, body, timeoutMs = 15000 }) {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (fetchErr) {
    if (fetchErr.name === 'TimeoutError' || fetchErr.name === 'AbortError') {
      throw new Error('Email service request timed out. Please try again.');
    }
    throw new Error('Email service unreachable. Please check your network connection.');
  }
  return response;
}

async function sendViaBrevo({ to, fullName, subject, html }) {
  const apiKey = process.env.BREVO_API_KEY;
  const fromEmail = process.env.EMAIL_FROM || process.env.BREVO_FROM_EMAIL;
  const fromName = process.env.EMAIL_FROM_NAME || 'Nexus Auth';

  if (!isConfiguredValue(apiKey) || !isConfiguredValue(fromEmail)) {
    throw new Error('Email service not configured. Set BREVO_API_KEY and EMAIL_FROM.');
  }

  const response = await postJson(BREVO_API_URL, {
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: {
      sender: { name: fromName, email: fromEmail },
      to: [{ email: to, name: fullName || to }],
      subject,
      htmlContent: html
    }
  });

  if (!response.ok) {
    let errorBody;
    try { errorBody = await response.json(); } catch (_) { errorBody = {}; }
    if (response.status === 401) {
      throw new Error('Email service authentication failed. Please check your Brevo API key.');
    }
    if (response.status === 403) {
      throw new Error(`Email service permission denied: ${errorBody?.message || 'Ensure your Brevo API key has Transactional Email permissions and your IP is authorized.'}`);
    }
    if (response.status === 400) {
      throw new Error(errorBody?.message || 'Email service rejected sender or recipient. Verify your sender email in Brevo.');
    }
    if (response.status === 429) {
      throw new Error('Email service rate limit reached. Please try again later.');
    }
    throw new Error(`Email service delivery failed (HTTP ${response.status}): ${errorBody?.message || 'Unknown error'}`);
  }

  return response.json();
}

function buildRawMimeEmail({ from, to, subject, html }) {
  const encodedSubject = `=?UTF-8?B?${Buffer.from(subject, 'utf8').toString('base64')}?=`;
  const lines = [
    ...(from ? [`From: ${from}`] : []),
    `To: ${to}`,
    `Subject: ${encodedSubject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    '',
    html
  ];
  return Buffer.from(lines.join('\r\n'), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function sendViaGmailApi({ to, subject, html }) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  const fromEmail = process.env.EMAIL_FROM || process.env.GMAIL_FROM_EMAIL;
  const fromName = process.env.EMAIL_FROM_NAME || 'Nexus Auth';

  if (
    !isConfiguredValue(clientId) ||
    !isConfiguredValue(clientSecret) ||
    !isConfiguredValue(refreshToken)
  ) {
    throw new Error('Email service not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REFRESH_TOKEN.');
  }

  let tokenRes;
  try {
    tokenRes = await fetch(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token'
      }).toString(),
      signal: AbortSignal.timeout(15000)
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw new Error('Email service token request timed out. Please try again.');
    }
    throw new Error('Email service unreachable while refreshing Google OAuth token.');
  }

  if (!tokenRes.ok) {
    throw new Error('Email service authentication failed. Please check Google OAuth credentials and refresh token.');
  }

  const tokenData = await tokenRes.json();
  const accessToken = tokenData.access_token;
  if (!accessToken) {
    throw new Error('Email service failed to obtain Google access token.');
  }

  const fromHeader = isConfiguredValue(fromEmail) ? `${fromName} <${fromEmail}>` : undefined;
  const raw = buildRawMimeEmail({ from: fromHeader, to, subject, html });

  const response = await postJson(GMAIL_SEND_URL, {
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: { raw }
  });

  if (!response.ok) {
    let errorBody;
    try { errorBody = await response.json(); } catch (_) { errorBody = {}; }
    if (response.status === 401 || response.status === 403) {
      throw new Error('Email service authentication failed. Ensure Gmail API send scope is authorized.');
    }
    if (response.status === 429) {
      throw new Error('Email service rate limit reached. Please try again later.');
    }
    throw new Error(`Email service delivery failed (HTTP ${response.status}): ${errorBody?.error?.message || 'Unknown error'}`);
  }

  return response.json();
}

async function sendViaResend({ to, subject, html }) {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || process.env.EMAIL_FROM;

  if (!isConfiguredValue(apiKey) || !isConfiguredValue(fromEmail)) {
    throw new Error('Email service not configured. Set valid RESEND_API_KEY and RESEND_FROM_EMAIL values.');
  }

  const response = await postJson(RESEND_API_URL, {
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json'
    },
    body: {
      from: `Nexus Auth <${fromEmail}>`,
      to: [to],
      subject,
      html
    }
  });

  if (!response.ok) {
    let errorBody;
    try { errorBody = await response.json(); } catch (_) { errorBody = {}; }

    if (response.status === 401) {
      throw new Error('Email service authentication failed. Please check the API key.');
    }
    if (response.status === 422) {
      throw new Error('Invalid sender email or unverified domain. Please check Resend configuration.');
    }
    if (response.status === 429) {
      throw new Error('Email service rate limit reached. Please try again later.');
    }
    throw new Error(`Email service delivery failed (HTTP ${response.status}): ${errorBody?.message || 'Unknown error'}`);
  }

  return response.json();
}

async function sendOTPEmail({ to, otp, fullName }) {
  const provider = resolveProvider();
  if (!provider) {
    throw new Error(
      'Email service not configured. Configure Brevo (BREVO_API_KEY + EMAIL_FROM), Gmail HTTPS API (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN), or Resend (RESEND_API_KEY).'
    );
  }

  const subject = 'Your Nexus Auth Password Reset Code';
  const html = buildOTPEmailHTML({ otp, fullName });

  if (provider === 'brevo') {
    return sendViaBrevo({ to, fullName, subject, html });
  }
  if (provider === 'gmail') {
    return sendViaGmailApi({ to, subject, html });
  }
  if (provider === 'resend') {
    return sendViaResend({ to, subject, html });
  }

  throw new Error(`Email service provider "${provider}" is not supported. Use brevo, gmail, or resend.`);
}

function buildOTPEmailHTML({ otp, fullName }) {
  const safeName = fullName ? escapeHtml(fullName) : 'there';
  const safeOtp = escapeHtml(otp);
  const year = new Date().getFullYear();

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Password Reset – Nexus Auth</title>
</head>
<body style="margin:0;padding:0;background:#0a0a1a;font-family:'Segoe UI',system-ui,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a1a;min-height:100vh;">
  <tr><td align="center" style="padding:40px 20px;">
    <table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;width:100%;">
      <tr><td style="background:linear-gradient(135deg,#6c3bff 0%,#b558f6 50%,#ff6b9d 100%);border-radius:16px 16px 0 0;padding:32px 40px;text-align:center;">
        <div style="display:inline-flex;align-items:center;gap:10px;">
          <div style="width:40px;height:40px;background:rgba(255,255,255,0.2);border-radius:10px;display:inline-block;line-height:40px;font-size:20px;text-align:center;">⬡</div>
          <span style="color:#ffffff;font-size:22px;font-weight:800;letter-spacing:-0.5px;">NEXUS AUTH</span>
        </div>
        <p style="color:rgba(255,255,255,0.8);margin:8px 0 0;font-size:14px;">Secure Authentication Platform</p>
      </td></tr>
      <tr><td style="background:#111128;padding:40px;border-left:1px solid rgba(108,59,255,0.3);border-right:1px solid rgba(108,59,255,0.3);">
        <h1 style="color:#ffffff;font-size:24px;font-weight:700;margin:0 0 8px;">Password Reset Request</h1>
        <p style="color:#9ca3c8;font-size:15px;line-height:1.6;margin:0 0 32px;">
          Hi ${safeName},<br>We received a request to reset your Nexus Auth password. Use the verification code below to continue.
        </p>
        <div style="background:linear-gradient(135deg,rgba(108,59,255,0.15),rgba(181,88,246,0.1));border:1px solid rgba(108,59,255,0.4);border-radius:12px;padding:28px;text-align:center;margin:0 0 32px;">
          <p style="color:#9ca3c8;font-size:13px;text-transform:uppercase;letter-spacing:2px;margin:0 0 12px;">Verification Code</p>
          <div style="font-size:48px;font-weight:900;letter-spacing:12px;color:#ffffff;font-family:'Courier New',monospace;background:linear-gradient(135deg,#b558f6,#6c3bff);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;">${safeOtp}</div>
          <p style="color:#ff6b9d;font-size:13px;margin:16px 0 0;">⏱ Expires in <strong>5 minutes</strong></p>
        </div>
        <div style="background:rgba(255,107,91,0.08);border:1px solid rgba(255,107,91,0.3);border-radius:8px;padding:16px;margin:0 0 24px;">
          <p style="color:#ff9f8f;font-size:13px;margin:0;line-height:1.6;">
            <strong>🔒 Security Notice:</strong> Never share this code with anyone. Nexus Auth staff will never ask for this code. If you did not request a password reset, please ignore this email and your password will remain unchanged.
          </p>
        </div>
        <p style="color:#6b7280;font-size:13px;line-height:1.6;margin:0;">
          This code will automatically expire 5 minutes after it was sent.
        </p>
      </td></tr>
      <tr><td style="background:#0d0d20;border:1px solid rgba(108,59,255,0.2);border-top:none;border-radius:0 0 16px 16px;padding:24px 40px;text-align:center;">
        <p style="color:#4b5280;font-size:12px;margin:0;">
          © ${year} Nexus Auth · Secure Authentication Platform<br>
          This is an automated message. Please do not reply.
        </p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}

module.exports = {
  sendOTPEmail,
  buildOTPEmailHTML,
  buildRawMimeEmail,
  escapeHtml,
  resolveProvider
};
