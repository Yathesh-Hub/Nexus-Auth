import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000',
  withCredentials: true,
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' }
});

const IGNORED_401_PATHS = ['/api/auth/me', '/api/auth/signin', '/api/auth/signup'];

API.interceptors.response.use(
  res => res,
  err => {
    const requestUrl = err.config?.url || '';
    const isIgnoredAuthCall = IGNORED_401_PATHS.some(path => requestUrl.includes(path));

    if (err.response?.status === 401 && !isIgnoredAuthCall) {
      window.dispatchEvent(new CustomEvent('auth:unauthorized'));
    }
    return Promise.reject(err);
  }
);

export default API;
