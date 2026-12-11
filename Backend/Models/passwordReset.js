const mongoose = require('mongoose');

const passwordResetSchema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true },
  accountType: { type: String, required: true, enum: ['applicant', 'admin', 'staff'] },
  codeHash: { type: String, required: true },
  attempts: { type: Number, required: true, default: 0 },
  requestedAt: { type: Date, required: true, default: Date.now },
  verifiedAt: { type: Date },
  expiresAt: { type: Date, required: true },
});

passwordResetSchema.index({ email: 1, accountType: 1 }, { unique: true });
passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model('PasswordReset', passwordResetSchema);
