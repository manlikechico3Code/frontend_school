const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

module.exports = { ADMIN_EMAIL, ADMIN_PASSWORD };
