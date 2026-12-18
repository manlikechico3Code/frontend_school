const mongoose = require('mongoose');

const staffAccountSchema = new mongoose.Schema(
  {
    staffNumber: { type: String, trim: true, maxlength: 30 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    subjects: { type: [{ type: String, trim: true, maxlength: 100 }], required: true },
    classes: {
      type: [{
        type: String,
        enum: ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'],
      }],
      required: true,
    },
    passportPhoto: { type: Buffer, required: true, select: false },
    passportPhotoContentType: {
      type: String,
      enum: ['image/jpeg', 'image/png'],
      required: true,
    },
    passwordHash: { type: String, select: false },
    status: {
      type: String,
      enum: ['pending', 'active', 'disabled'],
      default: 'pending',
      required: true,
    },
    inviteCodeHash: { type: String, select: false },
    inviteExpiresAt: { type: Date, select: false },
    inviteAttempts: { type: Number, default: 0, select: false },
    inviteSentAt: { type: Date },
    setupTokenHash: { type: String, select: false },
    setupTokenExpiresAt: { type: Date, select: false },
    activatedAt: { type: Date, default: null },
    sessionTokenHash: { type: String, select: false },
    sessionExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
);

staffAccountSchema.index({ email: 1 }, { unique: true });
staffAccountSchema.index({ staffNumber: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('StaffAccount', staffAccountSchema);
