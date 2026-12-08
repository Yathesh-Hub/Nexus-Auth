import API from './client';

export const signup         = data => API.post('/api/auth/signup', data);
export const signin         = data => API.post('/api/auth/signin', data);
export const getMe          = ()   => API.get('/api/auth/me');
export const logout         = ()   => API.post('/api/auth/logout');
export const updateProfile  = data => API.put('/api/auth/profile', data);
export const changePassword = data => API.put('/api/auth/change-password', data);
export const forgotPwd      = data => API.post('/api/auth/forgot-password', data);
export const verifyOtp      = data => API.post('/api/auth/verify-otp', data);
export const resetPwd       = data => API.post('/api/auth/reset-password', data);
