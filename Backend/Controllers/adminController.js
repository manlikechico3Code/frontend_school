const AdmissionsSettings = require('../Models/admissionsSettings');
const Admission = require('../Models/admission');
const AdminCredential = require('../Models/adminCredential');
const ExamSettings = require('../Models/examSettings');
const SchoolExamTimetable = require('../Models/schoolExamTimetable');
const { ADMIN_EMAIL, ADMIN_PASSWORD } = require('../config/adminCredentials');
const { verifyPassword } = require('../utils/applicantAuth');
const { notifyApplicants } = require('../utils/applicantNotifications');
const {
  clearAdminCookie,
  createAdminSession,
  readAdminCookie,
  revokeAdminSession,
  setAdminCookie,
} = require('../utils/adminSession');

const loginAdmin = async (req, res, next) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  try {
    const storedCredential = await AdminCredential.findOne({ key: 'primary-admin' })
      .select('+passwordHash');
    if (!storedCredential && (!ADMIN_EMAIL || !ADMIN_PASSWORD)) {
      return res.status(503).json({
        success: false,
        message: 'Administrator credentials are not set up. Use Forgot your password to create the database credential. If your admin email has changed, set ADMIN_EMAIL in Backend/.env and restart the backend.',
      });
    }

    const credentialsMatch = storedCredential
      ? email === storedCredential.email && await verifyPassword(password, storedCredential.passwordHash)
      : email === ADMIN_EMAIL && password === ADMIN_PASSWORD;

    if (!credentialsMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    setAdminCookie(res, createAdminSession());
    return res.json({ success: true, message: 'Login successful' });
  } catch (error) {
    return next(error);
  }
};

const logoutAdmin = (req, res) => {
  revokeAdminSession(readAdminCookie(req));
  clearAdminCookie(res);
  res.json({ success: true, message: 'Signed out successfully' });
};

const getAdmissionsWindow = async (_req, res, next) => {
  try {
    const settings = await AdmissionsSettings.findOne({ key: 'admissions' }).lean();
    res.json({
      opensAt: settings?.opensAt || null,
      closesAt: settings?.closesAt || null,
    });
  } catch (error) {
    next(error);
  }
};

const updateAdmissionsWindow = async (req, res, next) => {
  const opensAt = new Date(req.body?.opensAt);
  const closesAt = new Date(req.body?.closesAt);

  if (
    !req.body?.opensAt ||
    !req.body?.closesAt ||
    Number.isNaN(opensAt.getTime()) ||
    Number.isNaN(closesAt.getTime()) ||
    opensAt >= closesAt
  ) {
    return res.status(400).json({
      message: 'Provide a valid opening date and a closing date after it.',
    });
  }

  try {
    const settings = await AdmissionsSettings.findOneAndUpdate(
      { key: 'admissions' },
      { $set: { opensAt, closesAt } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    res.json({
      message: 'Admission window saved',
      opensAt: settings.opensAt,
      closesAt: settings.closesAt,
    });
  } catch (error) {
    next(error);
  }
};

const getExamSettingsKey = (req) => {
  const examType = req.params.type || 'entrance';
  if (!['school', 'entrance'].includes(examType)) {
    return '';
  }
  return `${examType}-exam`;
};

const getExamDetails = async (req, res, next) => {
  const key = getExamSettingsKey(req);
  if (!key) {
    return res.status(400).json({ message: 'Exam type must be school or entrance.' });
  }

  try {
    const exam = await ExamSettings.findOne({ key }).lean();
    res.json({
      examAt: exam?.examAt || null,
      venue: exam?.venue || '',
      instructions: exam?.instructions || '',
    });
  } catch (error) {
    next(error);
  }
};

const updateExamDetails = async (req, res, next) => {
  const key = getExamSettingsKey(req);
  if (!key) {
    return res.status(400).json({ message: 'Exam type must be school or entrance.' });
  }

  const examAt = new Date(req.body?.examAt);
  const venue = typeof req.body?.venue === 'string' ? req.body.venue.trim() : '';
  const instructions = typeof req.body?.instructions === 'string'
    ? req.body.instructions.trim()
    : '';

  if (!req.body?.examAt || Number.isNaN(examAt.getTime()) || !venue) {
    return res.status(400).json({
      message: 'Provide a valid exam date and time, and venue.',
    });
  }

  try {
    const exam = await ExamSettings.findOneAndUpdate(
      { key },
      { $set: { examAt, venue, instructions } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    if (key === 'entrance-exam') {
      const applicants = await Admission.find({}, '_id').lean();
      await notifyApplicants(applicants.map((applicant) => applicant._id), {
        type: 'entrance-exam',
        title: 'Entrance exam details updated',
        message: 'The school has published updated entrance exam details. Check your Exam Slip or Entrance Exam section.',
      });
    }

    res.json({
      message: `${key === 'school-exam' ? 'School' : 'Entrance'} exam details saved`,
      exam: {
        examAt: exam.examAt,
        venue: exam.venue,
        instructions: exam.instructions,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getSchoolExamTimetable = async (req, res, next) => {
  const level = req.params.level || 'junior';
  if (!['junior', 'senior'].includes(level)) {
    return res.status(400).json({ message: 'Timetable level must be junior or senior.' });
  }

  try {
    const timetable = await SchoolExamTimetable.findOne({ key: `${level}-school-exam` }).lean();
    res.json({
      level,
      entries: timetable?.entries || [],
      publishedEntries: timetable?.publishedEntries || [],
      publishedAt: timetable?.publishedAt || null,
    });
  } catch (error) {
    next(error);
  }
};

const saveSchoolExamTimetable = async (req, res, next) => {
  const level = req.params.level || 'junior';
  if (!['junior', 'senior'].includes(level)) {
    return res.status(400).json({ message: 'Timetable level must be junior or senior.' });
  }

  const entries = req.body?.entries;
  const publish = req.body?.publish === true;
  const classes = level === 'junior'
    ? ['JSS 1', 'JSS 2', 'JSS 3']
    : ['SS 1', 'SS 2', 'SS 3'];

  if (!Array.isArray(entries)) {
    return res.status(400).json({ message: 'Provide the school exam timetable entries.' });
  }

  const normalizedEntries = [];
  for (const entry of entries) {
    const subject = typeof entry?.subject === 'string' ? entry.subject.trim() : '';
    const schoolClass = typeof entry?.schoolClass === 'string' ? entry.schoolClass : '';
    const date = typeof entry?.date === 'string' ? entry.date : '';
    const startTime = typeof entry?.startTime === 'string' ? entry.startTime : '';
    const endTime = typeof entry?.endTime === 'string' ? entry.endTime : '';
    const dateParts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    const parsedDate = dateParts
      ? new Date(Date.UTC(Number(dateParts[1]), Number(dateParts[2]) - 1, Number(dateParts[3])))
      : null;
    const validDate = Boolean(
      parsedDate &&
      Number.isFinite(parsedDate.getTime()) &&
      parsedDate.toISOString().slice(0, 10) === date,
    );
    const validStartTime = !startTime || /^([01]\d|2[0-3]):[0-5]\d$/.test(startTime);
    const validEndTime = !endTime || /^([01]\d|2[0-3]):[0-5]\d$/.test(endTime);
    const hasEntryData = Boolean(subject || schoolClass || date || startTime || endTime);
    const isCompleteEntry = Boolean(
      subject &&
      subject.length <= 100 &&
      classes.includes(schoolClass) &&
      validDate &&
      startTime &&
      endTime &&
      validStartTime &&
      validEndTime &&
      startTime < endTime,
    );
    const isValidDraftEntry = Boolean(
      !hasEntryData ||
      (
        subject.length <= 100 &&
        (!schoolClass || classes.includes(schoolClass)) &&
        (!date || validDate) &&
        validStartTime &&
        validEndTime &&
        (!(startTime && endTime) || startTime < endTime)
      ),
    );

    if (
      publish ? !isCompleteEntry : !isValidDraftEntry
    ) {
      return res.status(400).json({
        message: publish
          ? 'Each timetable row needs a subject, valid class, date, and end time after its start time.'
          : 'Complete the timetable fields with valid values before saving this draft.',
      });
    }

    normalizedEntries.push({ subject, schoolClass, date, startTime, endTime });
  }

  if (publish && normalizedEntries.length === 0) {
    return res.status(400).json({ message: 'Add at least one exam before publishing the timetable.' });
  }

  const update = { $set: { entries: normalizedEntries } };
  if (publish) {
    update.$set.publishedEntries = normalizedEntries;
    update.$set.publishedAt = new Date();
  }

  try {
    const timetable = await SchoolExamTimetable.findOneAndUpdate(
      { key: `${level}-school-exam` },
      update,
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    );
    if (publish) {
      const classesForLevel = level === 'junior'
        ? ['JSS 1', 'JSS 2', 'JSS 3']
        : ['SS 1', 'SS 2', 'SS 3'];
      const applicants = await Admission.find({
        status: 'approved',
        course: { $in: classesForLevel },
      }, '_id').lean();
      const levelName = level === 'junior' ? 'Junior' : 'Senior';
      await notifyApplicants(applicants.map((applicant) => applicant._id), {
        type: 'school-exam',
        title: `${levelName} exam timetable published`,
        message: `The ${levelName.toLowerCase()} school exam timetable is available in the School Exam section of your dashboard.`,
      });
    }

    res.json({
      message: publish
        ? `${level === 'junior' ? 'Junior' : 'Senior'} exam timetable published to approved students.`
        : `${level === 'junior' ? 'Junior' : 'Senior'} exam timetable draft saved.`,
      level,
      entries: timetable.entries,
      publishedEntries: timetable.publishedEntries,
      publishedAt: timetable.publishedAt,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getExamDetails,
  getAdmissionsWindow,
  getSchoolExamTimetable,
  loginAdmin,
  logoutAdmin,
  updateExamDetails,
  updateAdmissionsWindow,
  saveSchoolExamTimetable,
};
