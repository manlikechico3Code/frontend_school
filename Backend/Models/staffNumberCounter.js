const mongoose = require('mongoose');

const staffNumberCounterSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, default: 'staff-number' },
  sequence: { type: Number, required: true, default: 0 },
});

module.exports = mongoose.model('StaffNumberCounter', staffNumberCounterSchema);
