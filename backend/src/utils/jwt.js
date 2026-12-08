'use strict';
const jwt = require('jsonwebtoken');

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET is not set or is too short (min 32 chars). Set it in your .env file.');
  }
  return secret;
}

const EXPIRES_IN = () => process.env.JWT_EXPIRES_IN || '7d';

function signToken(payload, options = {}) {
  return jwt.sign(payload, getSecret(), {
    expiresIn: options.expiresIn || EXPIRES_IN(),
    algorithm: 'HS256'
  });
}

function verifyToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: ['HS256'] });
}

const isProduction = process.env.NODE_ENV === 'production';
const isCrossSiteHttps = (process.env.CLIENT_URL || '').startsWith('https://');
const sameSite = process.env.COOKIE_SAME_SITE || (isProduction || isCrossSiteHttps ? 'none' : 'lax');

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction || isCrossSiteHttps || sameSite === 'none',
  sameSite,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/'
};

const CLEAR_COOKIE_OPTIONS = {
  httpOnly: COOKIE_OPTIONS.httpOnly,
  secure: COOKIE_OPTIONS.secure,
  sameSite: COOKIE_OPTIONS.sameSite,
  path: COOKIE_OPTIONS.path
};

module.exports = { signToken, verifyToken, COOKIE_OPTIONS, CLEAR_COOKIE_OPTIONS };
