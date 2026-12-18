const Admission = require('../Models/admission');
const StaffAccount = require('../Models/staffAccount');
const StudentResult = require('../Models/studentResult');
const allowedClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'];
const allowedTerms = ['First Term', 'Second Term', 'Third Term'];
const markFields = ['assignment', 'test', 'exam', 'project'];

const getResultSelection = (query) => {
  const schoolClass = query.class;
  const subject = typeof query.subject === 'string' ? query.subject.trim() : '';
  const term = query.term;
  const academicYear = query.academicYear;

  if (
    !allowedClasses.includes(schoolClass) ||
    !subject ||
    subject.length > 100 ||
    !allowedTerms.includes(term) ||
    typeof academicYear !== 'string' ||
    !/^\d{4}\/\d{4}$/.test(academicYear)
  ) {
    return null;
  }
  return { schoolClass, subject, term, academicYear };
};

const hasAssignedResultSelection = (staff, selection) => (
  staff &&
  staff.subjects.includes(selection.subject) &&
  staff.classes.includes(selection.schoolClass)
);

const getStaffClassResults = async (req, res, next) => {
  const selection = getResultSelection(req.query);
  if (!selection) {
    return res.status(400).json({ message: 'Choose a valid assigned class, subject, term, and academic session.' });
  }

  try {
    const staff = await StaffAccount.findById(req.staffId).select('subjects classes').lean();
    if (!hasAssignedResultSelection(staff, selection)) {
      return res.status(403).json({ message: 'You can only view results for your assigned subjects and classes.' });
    }

    const [students, results] = await Promise.all([
      Admission.find({
        status: 'approved',
        course: selection.schoolClass,
        isActive: { $ne: false },
        applicantPortalDisabled: { $ne: true },
      })
        .select('name course')
        .sort({ name: 1, _id: 1 })
        .lean(),
      StudentResult.find(selection)
        .select('studentId marks finalScore classPosition classSize publishedAt')
        .lean(),
    ]);

    return res.json({
      students: students.map((student) => ({
        id: student._id,
        name: student.name,
        course: student.course,
      })),
      results: results.map((result) => ({
        studentId: result.studentId,
        marks: result.marks,
        finalScore: result.finalScore,
        classPosition: result.classPosition,
        classSize: result.classSize,
        publishedAt: result.publishedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

const publishStudentResult = async (req, res, next) => {
  const selection = getResultSelection(req.body || {});
  const entries = req.body?.entries;
  if (
    !selection ||
    !Array.isArray(entries) ||
    entries.length !== 1 ||
    entries.some((entry) => (
      !entry ||
      typeof entry.studentId !== 'string' ||
      !/^[a-f\d]{24}$/i.test(entry.studentId) ||
      !entry.marks ||
      markFields.some((field) => (
        typeof entry.marks[field] !== 'number' ||
        !Number.isFinite(entry.marks[field]) ||
        !Number.isInteger(entry.marks[field]) ||
        entry.marks[field] < 0 ||
        entry.marks[field] > 100
      ))
    ))
  ) {
    return res.status(400).json({
      message: 'Choose one student and provide each mark as a whole number between 0 and 100.',
    });
  }

  try {
    const staff = await StaffAccount.findById(req.staffId).select('subjects classes').lean();
    if (!hasAssignedResultSelection(staff, selection)) {
      return res.status(403).json({ message: 'You can only publish results for your assigned subjects and classes.' });
    }

    const students = await Admission.find({
      status: 'approved',
      course: selection.schoolClass,
      isActive: { $ne: false },
      applicantPortalDisabled: { $ne: true },
    })
      .select('_id name')
      .sort({ name: 1, _id: 1 })
      .lean();
    const student = students.find((item) => item._id.toString() === entries[0].studentId);
    if (!student) {
      return res.status(409).json({
        message: 'That student is no longer an active approved member of this class. Reload the class list and try again.',
      });
    }

    const marks = Object.fromEntries(markFields.map((field) => [field, entries[0].marks[field]]));
    const finalScore = Number((markFields.reduce((sum, field) => sum + marks[field], 0) / markFields.length).toFixed(2));
    const publishedAt = new Date();
    await StudentResult.updateOne(
      {
        studentId: student._id,
        subject: selection.subject,
        schoolClass: selection.schoolClass,
        term: selection.term,
        academicYear: selection.academicYear,
      },
      {
        $set: {
          staffId: req.staffId,
          ...selection,
          marks,
          finalScore,
          publishedAt,
        },
      },
      { upsert: true, runValidators: true },
    );

    const results = await StudentResult.find({
      ...selection,
      studentId: { $in: students.map((item) => item._id) },
    })
      .sort({ finalScore: -1, studentId: 1 })
      .select('studentId marks finalScore classPosition classSize publishedAt')
      .lean();
    let previousScore = null;
    let position = 0;
    results.forEach((result, index) => {
      if (result.finalScore !== previousScore) {
        position = index + 1;
        previousScore = result.finalScore;
      }
      result.classPosition = position;
    });

    await StudentResult.bulkWrite(
      results.map((result) => ({
        updateOne: {
          filter: { _id: result._id },
          update: { $set: { classPosition: result.classPosition, classSize: results.length } },
        },
      })),
      { ordered: true },
    );

    return res.json({
      message: `Results for ${student.name} in ${selection.subject} have been published.`,
      publishedAt,
      results: results.map((result) => ({
        studentId: result.studentId,
        marks: result.marks,
        finalScore: result.finalScore,
        classPosition: result.classPosition,
        classSize: results.length,
        publishedAt: result.publishedAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};

const getApplicantResults = async (req, res, next) => {
  try {
    const student = await Admission.findById(req.applicantId).select('status course isActive applicantPortalDisabled').lean();
    if (!student) {
      return res.status(401).json({ message: 'Student account not found.' });
    }
    if (
      student.status !== 'approved' ||
      student.isActive === false ||
      student.applicantPortalDisabled
    ) {
      return res.json({ approved: false, results: [] });
    }

    const results = await StudentResult.find({
      studentId: req.applicantId,
      publishedAt: { $type: 'date' },
    })
      .select('subject schoolClass term academicYear marks finalScore classPosition classSize publishedAt staffId')
      .populate({ path: 'staffId', select: 'name' })
      .sort({ academicYear: -1, term: 1, subject: 1 })
      .lean();

    return res.json({
      approved: true,
      results: results.map((result) => ({
        subject: result.subject,
        schoolClass: result.schoolClass,
        term: result.term,
        academicYear: result.academicYear,
        marks: result.marks,
        finalScore: result.finalScore,
        classPosition: result.classPosition,
        classSize: result.classSize,
        publishedAt: result.publishedAt,
        teacherName: result.staffId?.name || '',
      })),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getApplicantResults,
  getStaffClassResults,
  publishStudentResult,
};
