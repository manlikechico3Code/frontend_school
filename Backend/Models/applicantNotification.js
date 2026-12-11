const mongoose = require('mongoose');

const applicantNotificationSchema = new mongoose.Schema(
  {
    applicantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admission',
      required: true,
    },
    type: {
      type: String,
      enum: ['application', 'school-exam', 'entrance-exam', 'announcement', 'fee'],
      required: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

applicantNotificationSchema.index({ applicantId: 1, createdAt: -1 });
applicantNotificationSchema.index({ applicantId: 1, readAt: 1 });

module.exports = mongoose.model('ApplicantNotification', applicantNotificationSchema);
