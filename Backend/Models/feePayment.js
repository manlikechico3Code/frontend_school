const mongoose = require('mongoose');

const feePaymentSchema = new mongoose.Schema(
  {
    applicantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admission',
      required: true,
    },
    feeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SchoolFee',
      required: true,
    },
    receipt: { type: Buffer, required: true, select: false },
    receiptContentType: {
      type: String,
      enum: ['image/jpeg', 'image/png', 'application/pdf'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'rejected'],
      default: 'pending',
      required: true,
    },
    reviewNote: { type: String, default: '', trim: true, maxlength: 500 },
    submittedAt: { type: Date, required: true, default: Date.now },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

feePaymentSchema.index({ applicantId: 1, feeId: 1 }, { unique: true });
feePaymentSchema.index({ status: 1, submittedAt: -1 });

module.exports = mongoose.model('FeePayment', feePaymentSchema);
