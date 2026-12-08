'use strict';
const router = require('express').Router();
const ctrl = require('../controllers/auth.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { authLimiter, otpRequestLimiter, otpVerifyLimiter } = require('../middleware/rateLimiter');
const {
  signupRules,
  signinRules,
  updateProfileRules,
  changePasswordRules,
  forgotPasswordRules,
  verifyOtpRules,
  resetPasswordRules,
  validate
} = require('../validators/auth.validators');

router.post('/signup',          authLimiter,       signupRules,          validate, ctrl.signup);
router.post('/signin',          authLimiter,       signinRules,          validate, ctrl.signin);
router.get( '/me',              requireAuth,                                        ctrl.me);
router.put( '/profile',         requireAuth,       updateProfileRules,   validate, ctrl.updateProfile);
router.put( '/change-password', requireAuth,       authLimiter, changePasswordRules, validate, ctrl.changePassword);
router.post('/logout',                                                              ctrl.logout);
router.post('/forgot-password', otpRequestLimiter, forgotPasswordRules,  validate, ctrl.forgotPassword);
router.post('/verify-otp',      otpVerifyLimiter,  verifyOtpRules,       validate, ctrl.verifyOtp);
router.post('/reset-password',  authLimiter,       resetPasswordRules,   validate, ctrl.resetPassword);

module.exports = router;
