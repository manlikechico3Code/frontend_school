const mongoose = require('mongoose');
const Admission = require('../Models/admission');
const AdminCredential = require('../Models/adminCredential');
const StaffAccount = require('../Models/staffAccount');

const allowedClasses = ['JSS 1', 'JSS 2', 'JSS 3', 'SS 1', 'SS 2', 'SS 3'];
const editableLimits = {
  name: 120,
  email: 254,
  phone: 30,
  state: 100,
  localGovernment: 100,
  gender: 30,
  parentName: 120,
  previousSchool: 120,
  message: 1000,
};
const editableFields = Object.keys(editableLimits);

const serializeStudent = (student) => ({
  id: student._id.toString(),
  name: student.name,
  email: student.email,
  phone: student.phone,
  state: student.state || '',
  localGovernment: student.localGovernment || '',
  gender: student.gender || '',
  parentName: student.parentName || '',
  previousSchool: student.previousSchool || '',
  course: student.course,
  studyStream: student.studyStream || '',
  message: student.message || '',
  isActive: student.isActive !== false && student.applicantPortalDisabled !== true,
  applicantPortalDisabled: student.applicantPortalDisabled === true,
  createdAt: student.createdAt,
});

const getManagedStudents = async (_req, res, next) => {
  try {
    const students = await Admission.find({ status: 'approved' })
      .select('name email phone state localGovernment gender parentName previousSchool course studyStream message status isActive applicantPortalDisabled createdAt')
      .sort({ name: 1, _id: 1 })
      .lean();
    return res.json({ students: students.map(serializeStudent) });
  } catch (error) {
    return next(error);
  }
};

const updateManagedStudent = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Provide a valid student record.' });
  }

  const body = req.body || {};
  const updates = {};
  for (const field of editableFields) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== 'string' || body[field].trim().length > editableLimits[field]) {
      return res.status(400).json({ message: `Provide a valid ${field} (up to ${editableLimits[field]} characters).` });
    }
    updates[field] = body[field].trim();
  }
  if (body.course !== undefined) updates.course = body.course;
  if (body.studyStream !== undefined) {
    if (typeof body.studyStream !== 'string') {
      return res.status(400).json({ message: 'Provide a valid senior school option.' });
    }
    updates.studyStream = body.studyStream.trim();
  }
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: 'Provide at least one student detail to update.' });
  }

  try {
    const student = await Admission.findOne({ _id: req.params.id, status: 'approved' });
    if (!student) {
      return res.status(404).json({ message: 'Approved student not found.' });
    }

    const nextName = updates.name === undefined ? student.name : updates.name;
    const nextEmail = updates.email === undefined ? student.email : updates.email.toLowerCase();
    const nextPhone = updates.phone === undefined ? student.phone : updates.phone;
    const nextCourse = updates.course === undefined ? student.course : updates.course;
    const nextStream = updates.studyStream === undefined ? (student.studyStream || '') : updates.studyStream;

    if (!nextName || !nextEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail) || !nextPhone) {
      return res.status(400).json({ message: 'Student name, a valid email, and phone number are required.' });
    }
    if (!allowedClasses.includes(nextCourse)) {
      return res.status(400).json({ message: 'Choose a valid student class.' });
    }
    if (nextCourse.startsWith('SS ') && !['Arts', 'Science'].includes(nextStream)) {
      return res.status(400).json({ message: 'Choose Arts or Science for a senior class.' });
    }
    if (!nextCourse.startsWith('SS ') && nextStream) {
      return res.status(400).json({ message: 'Junior students cannot have a senior school option.' });
    }

    if (nextEmail !== student.email) {
      const [existingStudent, adminCredential, staffAccount] = await Promise.all([
        Admission.exists({ email: nextEmail, _id: { $ne: student._id } }),
        AdminCredential.exists({ email: nextEmail }),
        StaffAccount.exists({ email: nextEmail }),
      ]);
      if (existingStudent || adminCredential || staffAccount) {
        return res.status(409).json({ message: 'That email address is already assigned to another account.' });
      }
    }

    Object.assign(student, updates, {
      email: nextEmail,
      studyStream: nextCourse.startsWith('SS ') ? nextStream : null,
    });
    await student.save();
    return res.json({ message: 'Student details updated.', student: serializeStudent(student) });
  } catch (error) {
    return next(error);
  }
};

const setManagedStudentActive = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Provide a valid student record.' });
  }
  if (typeof req.body?.isActive !== 'boolean') {
    return res.status(400).json({ message: 'Choose whether this student account should be active.' });
  }

  try {
    const student = await Admission.findOne({ _id: req.params.id, status: 'approved' });
    if (!student) {
      return res.status(404).json({ message: 'Approved student not found.' });
    }
    if (req.body.isActive && student.applicantPortalDisabled) {
      return res.status(409).json({
        message: 'This account is restricted to administrator access and cannot be reactivated as a student.',
      });
    }

    student.isActive = req.body.isActive;
    if (!student.isActive) {
      student.sessionTokenHash = undefined;
      student.sessionExpiresAt = undefined;
    }
    await student.save();
    return res.json({
      message: student.isActive ? 'Student account reactivated.' : 'Student account deactivated.',
      student: serializeStudent(student),
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  getManagedStudents,
  setManagedStudentActive,
  updateManagedStudent,
};
