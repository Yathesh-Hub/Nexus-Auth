# Nexus Auth

Full-stack authentication application organized into **Frontend** (React) and **Backend** (Node.js, Express, Supabase PostgreSQL, HTTPS Email API via Brevo / Gmail REST API / Resend).

---

## Project Structure

```
nexus-auth/
├── frontend/                  # 1. React Frontend
│   ├── public/
│   ├── src/
│   │   ├── api/               # Axios client & auth API wrappers
│   │   ├── components/        # AuthLayout, PasswordField, Notification, Route guards
│   │   ├── context/           # AuthContext (session state & unauthorized listener)
│   │   ├── pages/             # Landing, Signup, Signin, ForgotPassword, VerifyOtp, ResetPassword, Dashboard
│   │   ├── styles/            # Global CSS theme
│   │   └── utils/             # Shared email/password validation helpers
│   ├── .env
│   ├── .env.example
│   ├── .env.production
│   └── package.json
│
├── backend/                   # 2. Node.js + Express Backend
│   ├── src/
│   │   ├── controllers/       # Route handlers (auth, profile, password, OTP)
│   │   ├── db/                # PostgreSQL pool, schema.sql, migration runner
│   │   ├── middleware/        # JWT auth guard, rate limiters, error handler
│   │   ├── routes/            # Express API routes
│   │   ├── services/          # HTTPS email service (Brevo, Gmail API, Resend)
│   │   ├── utils/             # JWT signing/cookies & crypto OTP helpers
│   │   ├── validators/        # express-validator request rules
│   │   ├── app.js             # Express app setup
│   │   └── index.js           # Server entrypoint
│   ├── .env
│   ├── .env.example
│   └── package.json
│
├── package.json               # Root workspace scripts (frontend then backend)
└── README.md
```

---

## 1. Frontend (`frontend/`)

### Environment Setup

Copy `frontend/.env.example` to `frontend/.env` (already pre-configured for local dev):

```env
REACT_APP_API_URL=http://localhost:5000
```

### Frontend Commands

```bash
cd frontend
npm install
npm start       # Run development server on http://localhost:3000
npm run build   # Build production bundle
```

Or from `nexus-auth/`:

```bash
npm run frontend
npm run build:frontend
```

### Frontend Routes

| Route              | Access    | Page                         |
|--------------------|-----------|------------------------------|
| `/`                | Public    | Landing page (auth-aware)    |
| `/signup`          | Guest     | Account registration         |
| `/signin`          | Guest     | Account sign in              |
| `/forgot-password` | Public    | Request password reset OTP   |
| `/verify-otp`      | Public    | 6-digit OTP verification     |
| `/reset-password`  | Public    | Set new password             |
| `/dashboard`       | Protected | Account overview & settings  |

---

## 2. Backend (`backend/`)

### Environment Setup

Configure `backend/.env` (see `backend/.env.example`):

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:3000
JWT_SECRET=your_random_secret_at_least_32_characters
JWT_EXPIRES_IN=7d
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@db.YOUR_REF.supabase.co:5432/postgres

# Email OTP (Brevo HTTPS API — works on Render without a custom domain)
EMAIL_PROVIDER=brevo
BREVO_API_KEY=xkeysib-xxxxxxxxxxxxxxxxxxxx
EMAIL_FROM=your-verified-sender@gmail.com
EMAIL_FROM_NAME=Nexus Auth
```

### Database Migration

Creates the `users` and `password_reset_otps` tables, triggers, and cleanup function from `backend/src/db/schema.sql`:

```bash
cd backend
npm run migrate
```

### Backend Commands

```bash
cd backend
npm install
npm run dev     # Start with nodemon on http://localhost:5000
npm start       # Start production server
```

Or from `nexus-auth/`:

```bash
npm run migrate:backend
npm run dev:backend
npm run backend
```

### Backend API Endpoints

| Method | Endpoint                    | Auth Required | Description                        |
|--------|-----------------------------|---------------|------------------------------------|
| GET    | `/api/health`               | No            | Service health check               |
| POST   | `/api/auth/signup`          | No            | Register account & set auth cookie |
| POST   | `/api/auth/signin`          | No            | Authenticate & set auth cookie     |
| GET    | `/api/auth/me`              | Yes (cookie)  | Fetch authenticated user profile   |
| PUT    | `/api/auth/profile`         | Yes (cookie)  | Update user full name              |
| PUT    | `/api/auth/change-password` | Yes (cookie)  | Update password for signed-in user |
| POST   | `/api/auth/logout`          | No            | Clear authentication cookie        |
| POST   | `/api/auth/forgot-password` | No            | Generate & email 6-digit OTP       |
| POST   | `/api/auth/verify-otp`      | No            | Verify OTP & issue 15m reset token |
| POST   | `/api/auth/reset-password`  | No            | Reset password using reset token   |
