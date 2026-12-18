const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'manlikechicoc300@gmail.com').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';

module.exports = { ADMIN_EMAIL, ADMIN_PASSWORD };
