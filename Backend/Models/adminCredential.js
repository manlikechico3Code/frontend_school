const mongoose = require('mongoose');

const adminCredentialSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'primary-admin' },
  email: { type: String, required: true, trim: true, lowercase: true },
  passwordHash: { type: String, required: true, select: false },
});

module.exports = mongoose.model('AdminCredential', adminCredentialSchema);
