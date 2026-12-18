const { randomBytes, randomInt, timingSafeEqual } = require('crypto');
const Admission = require('../Models/admission');
const AdminCredential = require('../Models/adminCredential');
const StaffAccount = require('../Models/staffAccount');
const SchoolExamTimetable = require('../Models/schoolExamTimetable');
const { ADMIN_EMAIL } = require('../config/adminCredentials');
const { allocateStaffNumber, ensureStaffNumbers } = require('../utils/staffNumbers');
const { hashPassword, hashToken, verifyPassword } = require('../utils/applicantAuth');
const {
  clearStaffCookie,
  createStaffSessionToken,
  readStaffCookie,
  SESSION_MAX_AGE,
  setStaffCookie,
} = require('../utils/staffSession');
const { getEmailConfigurationError, sendStaffInvitationCode } = require('../utils/email');

const INVITATION_CODE_TTL = 10 * 60 * 1000;
const MAX_INVITATION_ATTEMPTS = 5;
const allowedStaffClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'];

const normalizeEmail = (email) => (
  typeof email === 'string' ? email.trim().toLowerCase() : ''
);

const isValidEmail = (email) => (
  email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
);

const staffSummary = (staff) => ({
  id: staff._id,
  staffNumber: staff.staffNumber,
  name: staff.name,
  email: staff.email,
  phone: staff.phone,
  subjects: staff.subjects,
  classes: staff.classes,
  hasPassportPhoto: Boolean(staff.passportPhotoContentType),
  status: staff.status,
  createdAt: staff.createdAt,
  inviteSentAt: staff.inviteSentAt,
  activatedAt: staff.activatedAt,
});

const parseStringArray = (value) => {
  if (typeof value !== 'string') {
    return null;
  }
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) && parsed.every((item) => typeof item === 'string')
      ? parsed
      : null;
  } catch {
    return null;
  }
};

const getPassportPhotoContentType = (buffer) => {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'image/jpeg';
  }
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  return '';
};

const createInvitationCode = async (staff) => {
  const code = String(randomInt(100000, 1000000));
  const now = new Date();
  staff.inviteCodeHash = await hashPassword(code);
  staff.inviteExpiresAt = new Date(now.getTime() + INVITATION_CODE_TTL);
  staff.inviteAttempts = 0;
  staff.inviteSentAt = now;
  staff.setupTokenHash = undefined;
  staff.setupTokenExpiresAt = undefined;
  await staff.save();
  return code;
};

const createStaffAccount = async (req, res, next) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = normalizeEmail(req.body?.email);
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  const subjects = parseStringArray(req.body?.subjects)
    ?.map((subject) => subject.trim())
    .filter(Boolean);
  const classes = parseStringArray(req.body?.classes);
  const photoContentType = req.file ? getPassportPhotoContentType(req.file.buffer) : '';

  if (
    !name ||
    name.length > 100 ||
    !isValidEmail(email) ||
    !/^[0-9+()\-\s]{7,20}$/.test(phone) ||
    phone.replace(/\D/g, '').length < 7 ||
    !subjects ||
    subjects.length === 0 ||
    subjects.length > 10 ||
    subjects.some((subject) => subject.length > 100) ||
    !classes ||
    classes.length === 0 ||
    classes.some((schoolClass) => !allowedStaffClasses.includes(schoolClass)) ||
    !req.file ||
    !photoContentType ||
    req.file.mimetype !== photoContentType
  ) {
    return res.status(400).json({
      message: 'Provide a staff name, valid email and phone, at least one subject and class, and a valid JPEG or PNG passport photo.',
    });
  }

  const configurationError = getEmailConfigurationError();
  if (configurationError) {
    return res.status(503).json({ message: configurationError });
  }

  try {
    const [existingStaff, existingApplicant, adminCredential] = await Promise.all([
      StaffAccount.exists({ email }),
      Admission.exists({ email }),
      AdminCredential.findOne({ key: 'primary-admin' }).select('email').lean(),
    ]);
    const adminEmail = adminCredential?.email || ADMIN_EMAIL;

    if (existingStaff || existingApplicant || email === adminEmail) {
      return res.status(409).json({
        message: 'That email is already linked to another portal account.',
      });
    }

    const staffNumber = await allocateStaffNumber();
    const staff = await StaffAccount.create({
      staffNumber,
      name,
      email,
      phone,
      subjects: [...new Set(subjects)],
      classes: [...new Set(classes)],
      passportPhoto: req.file.buffer,
      passportPhotoContentType: photoContentType,
    });
    const code = await createInvitationCode(staff);
    try {
      await sendStaffInvitationCode(staff.email, code, staff.name);
    } catch (error) {
      console.error('Staff invitation email delivery failed:', error.message);
      return res.status(503).json({
        message: 'The staff account was created, but the invitation email could not be sent. Check SMTP settings and resend the invitation.',
        staff: staffSummary(staff),
      });
    }

    return res.status(201).json({
      message: `Staff account created. A setup code was sent to ${staff.email}.`,
      staff: staffSummary(staff),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A staff account already exists for that email.' });
    }
    return next(error);
  }
};

const getStaffAccounts = async (_req, res, next) => {
  try {
    await ensureStaffNumbers();
    const staff = await StaffAccount.find()
      .select('staffNumber name email phone subjects classes passportPhotoContentType status createdAt inviteSentAt activatedAt')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({
      staff: staff.map(({ _id, passportPhotoContentType, ...account }) => ({
        ...account,
        id: _id,
        hasPassportPhoto: Boolean(passportPhotoContentType),
      })),
    });
  } catch (error) {
    return next(error);
  }
};

const getStaffAccountCount = async (_req, res, next) => {
  try {
    const count = await StaffAccount.countDocuments();
    return res.json({ count });
  } catch (error) {
    return next(error);
  }
};

const getStaffPhoto = async (req, res, next) => {
  if (typeof req.params.id !== 'string' || !/^[a-f\d]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ message: 'Provide a valid staff account.' });
  }

  try {
    const staff = await StaffAccount.findById(req.params.id)
      .select('+passportPhoto passportPhotoContentType');
    return sendStaffPhoto(staff, res);
  } catch (error) {
    return next(error);
  }
};

const sendStaffPhoto = (staff, res) => {
  if (!staff?.passportPhoto || !staff.passportPhotoContentType) {
    return res.status(404).json({ message: 'Passport photo not found.' });
  }
  res.set('Cache-Control', 'private, no-store');
  res.type(staff.passportPhotoContentType);
  return res.send(staff.passportPhoto);
};

const getCurrentStaffPhoto = async (req, res, next) => {
  try {
    const staff = await StaffAccount.findById(req.staffId)
      .select('+passportPhoto passportPhotoContentType');
    return sendStaffPhoto(staff, res);
  } catch (error) {
    return next(error);
  }
};

const resendStaffInvitation = async (req, res, next) => {
  if (typeof req.params.id !== 'string' || !/^[a-f\d]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ message: 'Provide a valid staff account.' });
  }

  const configurationError = getEmailConfigurationError();
  if (configurationError) {
    return res.status(503).json({ message: configurationError });
  }

  try {
    const staff = await StaffAccount.findById(req.params.id);
    if (!staff) {
      return res.status(404).json({ message: 'Staff account not found.' });
    }
    if (staff.status !== 'pending') {
      return res.status(400).json({ message: 'Invitation codes can only be resent for pending staff accounts.' });
    }

    const code = await createInvitationCode(staff);
    try {
      await sendStaffInvitationCode(staff.email, code, staff.name);
    } catch (error) {
      console.error('Staff invitation email delivery failed:', error.message);
      return res.status(503).json({
        message: 'Unable to send the invitation email. Check SMTP settings and try again.',
      });
    }
    return res.json({
      message: `A new setup code was sent to ${staff.email}.`,
      staff: staffSummary(staff),
    });
  } catch (error) {
    return next(error);
  }
};

const updateStaffStatus = async (req, res, next) => {
  const status = req.body?.status;
  if (!['active', 'disabled'].includes(status)) {
    return res.status(400).json({ message: 'Staff status must be active or disabled.' });
  }
  if (typeof req.params.id !== 'string' || !/^[a-f\d]{24}$/i.test(req.params.id)) {
    return res.status(400).json({ message: 'Provide a valid staff account.' });
  }

  try {
    const staff = await StaffAccount.findById(req.params.id);
    if (!staff) {
      return res.status(404).json({ message: 'Staff account not found.' });
    }
    if (staff.status === 'pending') {
      return res.status(400).json({ message: 'A pending account must complete setup before it can be enabled or disabled.' });
    }

    staff.status = status;
    if (status === 'disabled') {
      staff.sessionTokenHash = undefined;
      staff.sessionExpiresAt = undefined;
    }
    await staff.save();
    return res.json({ message: `Staff account ${status}.`, staff: staffSummary(staff) });
  } catch (error) {
    return next(error);
  }
};

const verifyStaffInvitation = async (req, res, next) => {
  const email = normalizeEmail(req.body?.email);
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (!isValidEmail(email) || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ message: 'Provide the staff email and six-digit setup code.' });
  }

  try {
    const staff = await StaffAccount.findOne({ email, status: 'pending' })
      .select('+inviteCodeHash +inviteExpiresAt +inviteAttempts');
    if (
      !staff ||
      !staff.inviteCodeHash ||
      !staff.inviteExpiresAt ||
      staff.inviteExpiresAt <= new Date() ||
      staff.inviteAttempts >= MAX_INVITATION_ATTEMPTS
    ) {
      return res.status(400).json({ message: 'The setup code is invalid or expired. Ask the administrator to resend it.' });
    }

    if (!(await verifyPassword(code, staff.inviteCodeHash))) {
      staff.inviteAttempts += 1;
      await staff.save();
      return res.status(400).json({ message: 'The setup code is incorrect.' });
    }

    const setupToken = randomBytes(32).toString('hex');
    staff.setupTokenHash = hashToken(setupToken);
    staff.setupTokenExpiresAt = new Date(Date.now() + INVITATION_CODE_TTL);
    staff.inviteCodeHash = undefined;
    staff.inviteExpiresAt = undefined;
    await staff.save();
    return res.json({ message: 'Code verified. Create your staff password.', setupToken });
  } catch (error) {
    return next(error);
  }
};

const completeStaffInvitation = async (req, res, next) => {
  const email = normalizeEmail(req.body?.email);
  const setupToken = typeof req.body?.setupToken === 'string' ? req.body.setupToken : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!isValidEmail(email) || !/^[a-f\d]{64}$/i.test(setupToken) || password.length < 8) {
    return res.status(400).json({
      message: 'Provide the verified setup session and a password of at least 8 characters.',
    });
  }

  try {
    const staff = await StaffAccount.findOne({ email, status: 'pending' })
      .select('+setupTokenHash +setupTokenExpiresAt');
    if (
      !staff ||
      !staff.setupTokenHash ||
      !staff.setupTokenExpiresAt ||
      staff.setupTokenExpiresAt <= new Date() ||
      !timingSafeEqual(
        Buffer.from(staff.setupTokenHash || '', 'hex'),
        Buffer.from(hashToken(setupToken), 'hex'),
      )
    ) {
      return res.status(400).json({ message: 'Verify a current staff setup code before creating a password.' });
    }

    staff.passwordHash = await hashPassword(password);
    staff.status = 'active';
    staff.activatedAt = new Date();
    staff.setupTokenHash = undefined;
    staff.setupTokenExpiresAt = undefined;
    await staff.save();
    return res.json({ message: 'Staff account activated. Sign in with your email and new password.' });
  } catch (error) {
    return next(error);
  }
};

const loginStaff = async (req, res, next) => {
  const email = normalizeEmail(req.body?.email);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    const staff = await StaffAccount.findOne({ email, status: 'active' }).select('+passwordHash');
    if (!staff || !(await verifyPassword(password, staff.passwordHash || ''))) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = createStaffSessionToken();
    staff.sessionTokenHash = hashToken(token);
    staff.sessionExpiresAt = new Date(Date.now() + SESSION_MAX_AGE);
    await staff.save();
    setStaffCookie(res, token);
    return res.json({ message: 'Signed in successfully.' });
  } catch (error) {
    return next(error);
  }
};

const getCurrentStaff = async (req, res, next) => {
  try {
    const staff = await StaffAccount.findById(req.staffId)
      .select('staffNumber name email phone subjects classes passportPhotoContentType status')
      .lean();
    if (!staff || staff.status !== 'active') {
      clearStaffCookie(res);
      return res.status(401).json({ message: 'Staff account not found or disabled.' });
    }
    return res.json({
      staff: {
        ...staff,
        hasPassportPhoto: Boolean(staff.passportPhotoContentType),
      },
    });
  } catch (error) {
    return next(error);
  }
};

const addStaffClass = async (req, res, next) => {
  const schoolClass = typeof req.body?.schoolClass === 'string'
    ? req.body.schoolClass.trim()
    : '';
  if (!allowedStaffClasses.includes(schoolClass)) {
    return res.status(400).json({ message: 'Choose a valid school class.' });
  }

  try {
    const currentStaff = await StaffAccount.findById(req.staffId).select('classes status').lean();
    if (!currentStaff || currentStaff.status !== 'active') {
      return res.status(401).json({ message: 'Staff account not found or disabled.' });
    }
    if (currentStaff.classes.includes(schoolClass)) {
      return res.status(409).json({ message: 'That class is already assigned to your staff account.' });
    }

    const staff = await StaffAccount.findOneAndUpdate(
      { _id: req.staffId, status: 'active', classes: { $ne: schoolClass } },
      { $addToSet: { classes: schoolClass } },
      { new: true, runValidators: true },
    ).select('classes').lean();
    if (!staff) {
      return res.status(409).json({ message: 'Your class assignments changed. Refresh your account and try again.' });
    }

    return res.json({
      message: `${schoolClass} was added to your assigned classes.`,
      classes: staff.classes,
    });
  } catch (error) {
    return next(error);
  }
};

const getStaffSchoolExamTimetable = async (req, res, next) => {
  try {
    const staff = await StaffAccount.findById(req.staffId).select('classes').lean();
    if (!staff) {
      return res.status(404).json({ message: 'Staff account not found.' });
    }

    const levels = [...new Set((staff.classes || []).map((schoolClass) => (
      schoolClass.startsWith('JSS ') ? 'junior' : 'senior'
    )))];
    const timetables = levels.length
      ? await SchoolExamTimetable.find({
        key: { $in: levels.map((level) => `${level}-school-exam`) },
      }).select('key publishedEntries publishedAt').lean()
      : [];

    return res.json({
      timetables: levels.map((level) => {
        const timetable = timetables.find((item) => item.key === `${level}-school-exam`);
        const entries = (timetable?.publishedEntries || [])
          .filter((entry) => staff.classes.includes(entry.schoolClass))
          .sort((left, right) => (
            left.date.localeCompare(right.date) ||
            left.startTime.localeCompare(right.startTime)
          ));

        return {
          level,
          entries,
          publishedAt: timetable?.publishedEntries?.length ? timetable.publishedAt : null,
        };
      }),
    });
  } catch (error) {
    return next(error);
  }
};

const logoutStaff = async (req, res, next) => {
  try {
    const token = readStaffCookie(req);
    if (token) {
      await StaffAccount.updateOne(
        { _id: req.staffId, sessionTokenHash: hashToken(token) },
        { $unset: { sessionTokenHash: 1, sessionExpiresAt: 1 } },
      );
    }
    clearStaffCookie(res);
    return res.json({ message: 'Signed out successfully.' });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  addStaffClass,
  completeStaffInvitation,
  createStaffAccount,
  getCurrentStaff,
  getCurrentStaffPhoto,
  getStaffAccountCount,
  getStaffSchoolExamTimetable,
  getStaffAccounts,
  getStaffPhoto,
  loginStaff,
  logoutStaff,
  resendStaffInvitation,
  updateStaffStatus,
  verifyStaffInvitation,
};
