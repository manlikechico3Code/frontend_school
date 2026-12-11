const mongoose = require('mongoose');

const timetableEntrySchema = new mongoose.Schema(
  {
    subject: { type: String, trim: true, maxlength: 100, default: '' },
    schoolClass: {
      type: String,
      enum: ['', 'JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'],
      default: '',
    },
    date: { type: String, default: '' },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
  },
  { _id: false },
);

const schoolExamTimetableSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'school-exam' },
    entries: { type: [timetableEntrySchema], default: [] },
    publishedEntries: { type: [timetableEntrySchema], default: [] },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.model('SchoolExamTimetable', schoolExamTimetableSchema);
