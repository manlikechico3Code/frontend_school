const mongoose = require('mongoose');

const schoolFeeSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'school-fees' },
    bankName: { type: String, required: true, trim: true, maxlength: 100 },
    accountName: { type: String, required: true, trim: true, maxlength: 100 },
    accountNumber: { type: String, required: true, trim: true, maxlength: 20 },
  },
  { timestamps: true },
);

module.exports = mongoose.model('SchoolFeeSettings', schoolFeeSettingsSchema);
