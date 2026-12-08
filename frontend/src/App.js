import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';

import Landing       from './pages/Landing';
import Signup        from './pages/Signup';
import Signin        from './pages/Signin';
import ForgotPassword from './pages/ForgotPassword';
import VerifyOtp     from './pages/VerifyOtp';
import ResetPassword  from './pages/ResetPassword';
import Dashboard     from './pages/Dashboard';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/"               element={<Landing />} />
        <Route path="/signup"         element={<PublicRoute><Signup /></PublicRoute>} />
        <Route path="/signin"         element={<PublicRoute><Signin /></PublicRoute>} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-otp"     element={<VerifyOtp />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/dashboard"      element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="*"               element={<Landing />} />
      </Routes>
    </AuthProvider>
  );
}
