'use strict';
const { body, validationResult } = require('express-validator');

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,128}$/;

const emailChain = (field = 'email') =>
  body(field)
    .trim()
    .isEmail().withMessage('Valid email address is required')
    .normalizeEmail({
      gmail_remove_dots: false,
      gmail_remove_subaddress: false,
      outlookdotcom_remove_subaddress: false,
      yahoo_remove_subaddress: false,
      icloud_remove_subaddress: false
    });

const strongPasswordChain = (field = 'password') =>
  body(field)
    .isLength({ min: 8, max: 128 }).withMessage('Password must be 8–128 characters')
    .matches(PASSWORD_REGEX).withMessage('Password must include uppercase, lowercase, number and special character (no spaces)');

const signupRules = [
  body('full_name').trim().notEmpty().withMessage('Full name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),
  emailChain(),
  strongPasswordChain('password'),
  body('confirm_password').custom((val, { req }) => {
    if (val !== req.body.password) throw new Error('Passwords do not match');
    return true;
  })
];

const signinRules = [
  emailChain(),
  body('password').notEmpty().withMessage('Password is required')
];

const updateProfileRules = [
  body('full_name').trim().notEmpty().withMessage('Full name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters')
];

const changePasswordRules = [
  body('current_password').notEmpty().withMessage('Current password is required'),
  strongPasswordChain('new_password'),
  body('confirm_password').custom((val, { req }) => {
    if (val !== req.body.new_password) throw new Error('Passwords do not match');
    return true;
  })
];

const forgotPasswordRules = [emailChain()];

const verifyOtpRules = [
  emailChain(),
  body('otp').trim().isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits')
    .isNumeric().withMessage('OTP must be numeric')
];

const resetPasswordRules = [
  emailChain(),
  body('reset_token').notEmpty().withMessage('Reset token is required'),
  strongPasswordChain('password'),
  body('confirm_password').custom((val, { req }) => {
    if (val !== req.body.password) throw new Error('Passwords do not match');
    return true;
  })
];

function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: errors.array()[0].msg,
      errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
    });
  }
  next();
}

module.exports = {
  PASSWORD_REGEX,
  signupRules,
  signinRules,
  updateProfileRules,
  changePasswordRules,
  forgotPasswordRules,
  verifyOtpRules,
  resetPasswordRules,
  validate
};
