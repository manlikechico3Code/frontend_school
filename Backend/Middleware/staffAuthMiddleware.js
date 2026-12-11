const StaffAccount = require('../Models/staffAccount');
const { hashToken } = require('../utils/applicantAuth');
const { clearStaffCookie, readStaffCookie } = require('../utils/staffSession');

const requireStaff = async (req, res, next) => {
  const token = readStaffCookie(req);
  if (!token) {
    return res.status(401).json({ message: 'Please sign in to your staff portal.' });
  }

  try {
    const staff = await StaffAccount.findOne({
      sessionTokenHash: hashToken(token),
      sessionExpiresAt: { $gt: new Date() },
      status: 'active',
    }).select('_id');

    if (!staff) {
      clearStaffCookie(res);
      return res.status(401).json({ message: 'Your staff session has expired. Please sign in again.' });
    }

    req.staffId = staff._id;
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = requireStaff;
