const nodemailer = require('nodemailer');

const createTransporter = () => {
  const port = Number(process.env.SMTP_PORT);
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === 'true' || port === 465,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const getEmailConfigurationError = () => {
  const missing = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS']
    .filter((name) => !process.env[name]);

  if (missing.length) {
    return `Email recovery is not configured. Add ${missing.join(', ')} to Backend/.env.`;
  }

  if (!Number.isInteger(Number(process.env.SMTP_PORT))) {
    return 'SMTP_PORT must be a valid port number in Backend/.env.';
  }

  return '';
};

const sendPasswordResetCode = async (email, code, accountType) => {
  const configurationError = getEmailConfigurationError();
  if (configurationError) {
    throw new Error(configurationError);
  }

  await createTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: accountType === 'admin'
      ? 'CSS Ukpo administrator password reset code'
      : 'CSS Ukpo password reset code',
    text: `Your ${accountType} password reset code is ${code}. It expires in 10 minutes. If you did not request this code, you can ignore this email.`,
  });
};

const sendStaffInvitationCode = async (email, code, name) => {
  const configurationError = getEmailConfigurationError();
  if (configurationError) {
    throw new Error(configurationError);
  }

  await createTransporter().sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to: email,
    subject: 'Your CSS Ukpo staff account setup code',
    text: `Hello ${name},\n\nAn administrator created a staff portal account for you. Open the CSS Ukpo portal and choose "First-time staff setup", then enter this code: ${code}\n\nThe code expires in 10 minutes. If you were not expecting this invitation, contact the school administrator.`,
  });
};

module.exports = {
  getEmailConfigurationError,
  sendPasswordResetCode,
  sendStaffInvitationCode,
};
