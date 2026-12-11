const mongoose = require('mongoose');

const schoolFeeSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 100 },
    amount: { type: Number, required: true, min: 0.01, max: 1000000000 },
    classes: {
      type: [{
        type: String,
        enum: ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'],
      }],
      required: true,
    },
    description: { type: String, default: '', trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'draft',
      required: true,
    },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

schoolFeeSchema.index({ status: 1, classes: 1, publishedAt: -1 });

module.exports = mongoose.model('SchoolFee', schoolFeeSchema);
