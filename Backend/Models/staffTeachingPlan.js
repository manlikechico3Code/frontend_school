const mongoose = require('mongoose');

const staffTeachingPlanSchema = new mongoose.Schema(
  {
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffAccount',
      required: true,
    },
    subject: { type: String, trim: true, maxlength: 100, required: true },
    schoolClass: {
      type: String,
      enum: ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'],
      required: true,
    },
    term: {
      type: String,
      enum: ['First Term', 'Second Term', 'Third Term'],
      required: true,
    },
    topics: {
      type: [{ type: String, trim: true, maxlength: 200 }],
      default: [],
      validate: {
        validator: (topics) => topics.length <= 60,
        message: 'A term plan can contain no more than 60 topics.',
      },
    },
    publishedTopics: {
      type: [{ type: String, trim: true, maxlength: 200 }],
      default: [],
    },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

staffTeachingPlanSchema.index(
  { staffId: 1, subject: 1, schoolClass: 1, term: 1 },
  { unique: true },
);
staffTeachingPlanSchema.index({ schoolClass: 1, term: 1, subject: 1 });

module.exports = mongoose.model('StaffTeachingPlan', staffTeachingPlanSchema);
