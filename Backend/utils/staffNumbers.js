const StaffAccount = require('../Models/staffAccount');
const StaffNumberCounter = require('../Models/staffNumberCounter');

const allocateStaffNumber = async () => {
  let counter;
  try {
    counter = await StaffNumberCounter.findOneAndUpdate(
      { key: 'staff-number' },
      { $inc: { sequence: 1 } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
    counter = await StaffNumberCounter.findOneAndUpdate(
      { key: 'staff-number' },
      { $inc: { sequence: 1 } },
      { returnDocument: 'after' },
    );
  }
  if (!counter) {
    throw new Error('Unable to allocate a staff number.');
  }
  return `CSS/STAFF/${String(counter.sequence).padStart(4, '0')}`;
};

const ensureStaffNumbers = async () => {
  const staffWithoutNumber = await StaffAccount.find({
    $or: [
      { staffNumber: { $exists: false } },
      { staffNumber: null },
      { staffNumber: '' },
    ],
  })
    .select('_id')
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  for (const staff of staffWithoutNumber) {
    const staffNumber = await allocateStaffNumber();
    await StaffAccount.updateOne(
      {
        _id: staff._id,
        $or: [
          { staffNumber: { $exists: false } },
          { staffNumber: null },
          { staffNumber: '' },
        ],
      },
      { $set: { staffNumber } },
    );
  }
};

module.exports = { allocateStaffNumber, ensureStaffNumbers };
