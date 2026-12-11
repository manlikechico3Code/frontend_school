const mongoose = require('mongoose');

const examSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'entrance-exam' },
    examAt: { type: Date, required: true },
    venue: { type: String, required: true, trim: true },
    instructions: { type: String, default: '', trim: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model('ExamSettings', examSettingsSchema);
