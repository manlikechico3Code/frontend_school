const { randomInt } = require('crypto');
const Admission = require('../Models/admission');
const AdminCredential = require('../Models/adminCredential');
const PasswordReset = require('../Models/passwordReset');
const StaffAccount = require('../Models/staffAccount');
const { ADMIN_EMAIL } = require('../config/adminCredentials');
const { hashPassword, verifyPassword } = require('../utils/applicantAuth');
const { revokeAllAdminSessions } = require('../utils/adminSession');
const { getEmailConfigurationError, sendPasswordResetCode } = require('../utils/email');

const RESET_CODE_TTL = 10 * 60 * 1000;
const RESEND_DELAY = 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;
const GENERIC_REQUEST_MESSAGE = 'If an account exists for this email, a verification code has been sent.';

const normalizeEmail = (email) => (
  typeof email === 'string' ? email.trim().toLowerCase() : ''
);

const findAccountType = async (email, requestedAccountType = '') => {
  const credential = await AdminCredential.findOne({ key: 'primary-admin' }).lean();
  const isAdminEmail = email === (credential?.email || ADMIN_EMAIL);
  if (requestedAccountType === 'admin') {
    return isAdminEmail ? 'admin' : '';
  }
  if (isAdminEmail) {
    return 'admin';
  }
  if (await Admission.exists({ email })) {
    return 'applicant';
  }
  if (await StaffAccount.exists({ email, status: 'active' })) {
    return 'staff';
  }
  return '';
};

const requestPasswordReset = async (req, res, next) => {
  const email = normalizeEmail(req.body?.email);

  if (!email) {
    return res.status(400).json({ message: 'Provide a valid email.' });
  }

  const configurationError = getEmailConfigurationError();
  if (configurationError) {
    return res.status(503).json({ message: configurationError });
  }

  try {
    const requestedAccountType = req.body?.accountType === 'admin' ? 'admin' : '';
    const accountType = await findAccountType(email, requestedAccountType);
    if (!accountType) {
      if (requestedAccountType === 'admin') {
        return res.status(400).json({ message: 'That email is not configured for administrator sign-in.' });
      }
      return res.json({ message: GENERIC_REQUEST_MESSAGE });
    }

    await PasswordReset.deleteMany({ email, accountType: { $ne: accountType } });
    const now = new Date();
    const previousRequest = await PasswordReset.findOne({ email, accountType });
    if (previousRequest && now - previousRequest.requestedAt < RESEND_DELAY) {
      return res.json({ message: GENERIC_REQUEST_MESSAGE });
    }

    const code = String(randomInt(100000, 1000000));
    const reset = await PasswordReset.findOneAndUpdate(
      { email, accountType },
      {
        $set: {
          codeHash: await hashPassword(code),
          attempts: 0,
          requestedAt: now,
          expiresAt: new Date(now.getTime() + RESET_CODE_TTL),
        },
        $unset: { verifiedAt: 1 },
      },
      { new: true, upsert: true, runValidators: true },
    );

    try {
      await sendPasswordResetCode(email, code, accountType);
    } catch (error) {
      await PasswordReset.deleteOne({ _id: reset._id, codeHash: reset.codeHash });
      console.error('Password reset email delivery failed:', error.message);
      return res.status(503).json({
        message: 'Unable to send the reset code. Check the SMTP settings in Backend/.env and try again.',
      });
    }

    return res.json({ message: GENERIC_REQUEST_MESSAGE });
  } catch (error) {
    return next(error);
  }
};

const verifyPasswordResetCode = async (req, res, next) => {
  const email = normalizeEmail(req.body?.email);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const accountType = req.body?.accountType;

  if (
    !email ||
    !/^\d{6}$/.test(code) ||
    (accountType !== undefined && !['applicant', 'admin', 'staff'].includes(accountType))
  ) {
    return res.status(400).json({
      message: 'Provide a valid email, account type, and six-digit code.',
    });
  }

  try {
    const resetFilter = {
      email,
      expiresAt: { $gt: new Date() },
    };
    if (accountType) {
      resetFilter.accountType = accountType;
    }
    const reset = await PasswordReset.findOne(resetFilter).sort({ requestedAt: -1 });
    if (!reset || reset.attempts >= MAX_CODE_ATTEMPTS) {
      return res.status(400).json({ message: 'The reset code is invalid or expired. Request a new code.' });
    }

    if (!(await verifyPassword(code, reset.codeHash))) {
      reset.attempts += 1;
      await reset.save();
      const message = reset.attempts >= MAX_CODE_ATTEMPTS
        ? 'Too many incorrect attempts. Request a new code.'
        : 'The reset code is incorrect.';
      return res.status(400).json({ message });
    }

    reset.verifiedAt = new Date();
    await reset.save();
    return res.json({ message: 'Code verified. Create a new password.' });
  } catch (error) {
    return next(error);
  }
};

const confirmPasswordReset = async (req, res, next) => {
  const email = normalizeEmail(req.body?.email);
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const accountType = req.body?.accountType;

  if (
    !email ||
    newPassword.length < 8 ||
    (accountType !== undefined && !['applicant', 'admin', 'staff'].includes(accountType))
  ) {
    return res.status(400).json({
      message: 'Provide a valid email, account type, and password of at least 8 characters.',
    });
  }

  try {
    const resetFilter = {
      email,
      verifiedAt: { $exists: true },
      expiresAt: { $gt: new Date() },
    };
    if (accountType) {
      resetFilter.accountType = accountType;
    }
    const reset = await PasswordReset.findOne(resetFilter).sort({ requestedAt: -1 });
    if (!reset) {
      return res.status(400).json({ message: 'Verify a current reset code before choosing a new password.' });
    }

    const passwordHash = await hashPassword(newPassword);
    if (reset.accountType === 'applicant') {
      const result = await Admission.updateOne(
        { email, isActive: { $ne: false }, applicantPortalDisabled: { $ne: true } },
        {
          $set: { passwordHash },
          $unset: { sessionTokenHash: 1, sessionExpiresAt: 1 },
        },
      );
      if (!result.matchedCount) {
        await PasswordReset.deleteOne({ _id: reset._id });
        return res.status(400).json({ message: 'The account could not be found. Request a new code.' });
      }
    } else if (reset.accountType === 'admin') {
      const adminEmail = (await findAccountType(email)) === 'admin';
      if (!adminEmail) {
        await PasswordReset.deleteOne({ _id: reset._id });
        return res.status(400).json({ message: 'The account could not be found. Request a new code.' });
      }

      const credential = await AdminCredential.findOneAndUpdate(
        { key: 'primary-admin' },
        { $set: { email, passwordHash } },
        { new: true, upsert: true, runValidators: true },
      );
      if (!credential) {
        return res.status(500).json({ message: 'Unable to update the administrator password.' });
      }
      revokeAllAdminSessions();
    } else {
      const result = await StaffAccount.updateOne(
        { email, status: 'active' },
        {
          $set: { passwordHash },
          $unset: { sessionTokenHash: 1, sessionExpiresAt: 1 },
        },
      );
      if (!result.matchedCount) {
        await PasswordReset.deleteOne({ _id: reset._id });
        return res.status(400).json({ message: 'The account could not be found. Request a new code.' });
      }
    }

    await PasswordReset.deleteOne({ _id: reset._id });
    return res.json({ message: 'Password reset successfully. Sign in with your new password.' });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  confirmPasswordReset,
  requestPasswordReset,
  verifyPasswordResetCode,
};
