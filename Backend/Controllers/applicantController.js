const Admission = require('../Models/admission');
const ApplicantNotification = require('../Models/applicantNotification');
const ExamSettings = require('../Models/examSettings');
const { getApplicantFees } = require('./feeController');
const SchoolExamTimetable = require('../Models/schoolExamTimetable');
const {
  clearApplicantCookie,
  createSessionToken,
  hashToken,
  readApplicantCookie,
  setApplicantCookie,
  SESSION_MAX_AGE,
  verifyPassword,
} = require('../utils/applicantAuth');

const loginApplicant = async (req, res, next) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const admission = await Admission.findOne({ email }).select('+passwordHash');
    if (
      !admission ||
      admission.isActive === false ||
      admission.applicantPortalDisabled ||
      !(await verifyPassword(password, admission.passwordHash || ''))
    ) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = createSessionToken();
    await Admission.updateOne(
      { _id: admission._id },
      {
        $set: {
          sessionTokenHash: hashToken(token),
          sessionExpiresAt: new Date(Date.now() + SESSION_MAX_AGE),
        },
      },
    );

    setApplicantCookie(res, token);
    res.json({ message: 'Signed in successfully' });
  } catch (error) {
    next(error);
  }
};

const getCurrentApplicant = async (req, res, next) => {
  try {
    const [admission, exam] = await Promise.all([
      Admission.findById(req.applicantId),
      ExamSettings.findOne({ key: 'entrance-exam' }).lean(),
    ]);
    if (!admission) {
      clearApplicantCookie(res);
      return res.status(401).json({ message: 'Applicant account not found' });
    }
    const schoolLevel = admission.course?.startsWith('JSS ')
      ? 'junior'
      : admission.course?.startsWith('SS ')
        ? 'senior'
        : '';
    const schoolTimetable = admission.status === 'approved' && schoolLevel
      ? await SchoolExamTimetable.findOne({ key: `${schoolLevel}-school-exam` }).lean()
      : null;

    res.json({
      admission,
      exam: exam
        ? {
            examAt: exam.examAt,
            venue: exam.venue,
            instructions: exam.instructions,
          }
        : null,
      schoolExamTimetable: admission.status === 'approved' && schoolTimetable?.publishedEntries?.length
        ? {
            level: schoolLevel,
            entries: schoolTimetable.publishedEntries,
            publishedAt: schoolTimetable.publishedAt,
          }
        : null,
    });
  } catch (error) {
    next(error);
  }
};

const getApplicantNotifications = async (req, res, next) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      ApplicantNotification.find({ applicantId: req.applicantId })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      ApplicantNotification.countDocuments({ applicantId: req.applicantId, readAt: null }),
    ]);

    res.json({ notifications, unreadCount });
  } catch (error) {
    next(error);
  }
};

const markApplicantNotificationsRead = async (req, res, next) => {
  try {
    await ApplicantNotification.updateMany(
      { applicantId: req.applicantId, readAt: null },
      { $set: { readAt: new Date() } },
    );
    const notifications = await ApplicantNotification.find({ applicantId: req.applicantId })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({ notifications, unreadCount: 0 });
  } catch (error) {
    next(error);
  }
};

const logoutApplicant = async (req, res, next) => {
  const token = readApplicantCookie(req);
  try {
    if (token) {
      await Admission.updateOne(
        { sessionTokenHash: hashToken(token) },
        { $unset: { sessionTokenHash: 1, sessionExpiresAt: 1 } },
      );
    }
    clearApplicantCookie(res);
    res.json({ message: 'Signed out successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getApplicantNotifications,
  getApplicantFees,
  getCurrentApplicant,
  loginApplicant,
  logoutApplicant,
  markApplicantNotificationsRead,
};
