const mongoose = require('mongoose');

const studentResultSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admission',
      required: true,
    },
    staffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'StaffAccount',
      required: true,
    },
    schoolClass: {
      type: String,
      enum: ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'],
      required: true,
    },
    subject: { type: String, trim: true, maxlength: 100, required: true },
    term: {
      type: String,
      enum: ['First Term', 'Second Term', 'Third Term'],
      required: true,
    },
    academicYear: {
      type: String,
      match: /^\d{4}\/\d{4}$/,
      required: true,
    },
    marks: {
      assignment: {
        type: Number,
        min: 0,
        max: 100,
        required: true,
        validate: { validator: Number.isInteger, message: 'Mark must be a whole number.' },
      },
      test: {
        type: Number,
        min: 0,
        max: 100,
        required: true,
        validate: { validator: Number.isInteger, message: 'Mark must be a whole number.' },
      },
      exam: {
        type: Number,
        min: 0,
        max: 100,
        required: true,
        validate: { validator: Number.isInteger, message: 'Mark must be a whole number.' },
      },
      project: {
        type: Number,
        min: 0,
        max: 100,
        required: true,
        validate: { validator: Number.isInteger, message: 'Mark must be a whole number.' },
      },
    },
    finalScore: { type: Number, min: 0, max: 100, required: true },
    classPosition: { type: Number, min: 1, required: true },
    classSize: { type: Number, min: 1, required: true },
    publishedAt: { type: Date, required: true },
  },
  { timestamps: true },
);

studentResultSchema.index(
  { studentId: 1, subject: 1, schoolClass: 1, term: 1, academicYear: 1 },
  { unique: true },
);
studentResultSchema.index({ schoolClass: 1, subject: 1, term: 1, academicYear: 1, finalScore: -1 });

module.exports = mongoose.model('StudentResult', studentResultSchema);
