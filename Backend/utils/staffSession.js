const { randomBytes } = require('crypto');
const { hashToken } = require('./applicantAuth');

const COOKIE_NAME = 'staff_session';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

const createStaffSessionToken = () => randomBytes(32).toString('hex');

const setStaffCookie = (res, token) => {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE,
    path: '/',
  });
};

const clearStaffCookie = (res) => {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  });
};

const readStaffCookie = (req) => {
  const cookie = (req.headers.cookie || '')
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`));

  return cookie ? cookie.slice(COOKIE_NAME.length + 1) : '';
};

module.exports = {
  clearStaffCookie,
  createStaffSessionToken,
  readStaffCookie,
  SESSION_MAX_AGE,
  setStaffCookie,
};
