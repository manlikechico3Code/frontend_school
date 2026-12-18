const express = require('express');
const {
  getExamDetails,
  getAdmissionsWindow,
  getSchoolExamTimetable,
  loginAdmin,
  logoutAdmin,
  updateExamDetails,
  updateAdmissionsWindow,
  saveSchoolExamTimetable,
} = require('../Controllers/adminController');
const {
  createStaffAccount,
  getStaffAccountCount,
  getStaffAccounts,
  getStaffPhoto,
  resendStaffInvitation,
  updateStaffStatus,
} = require('../Controllers/staffController');
const {
  archiveFee,
  createFee,
  deleteDraftFee,
  getAdminFees,
  publishDraftFee,
  saveFeeAccount,
  updateDraftFee,
} = require('../Controllers/feeController');
const {
  getAdminFeeReceiptFile,
  getAdminFeeReceipts,
  reviewFeeReceipt,
} = require('../Controllers/feePaymentController');
const requireAdmin = require('../Middleware/adminAuthMiddleware');
const uploadStaffPhoto = require('../Middleware/staffPhotoUpload');
const {
  getManagedStudents,
  setManagedStudentActive,
  updateManagedStudent,
} = require('../Controllers/adminStudentController');

const router = express.Router();

router.post('/login', loginAdmin);
router.post('/logout', requireAdmin, logoutAdmin);
router.get('/admissions-window', requireAdmin, getAdmissionsWindow);
router.put('/admissions-window', requireAdmin, updateAdmissionsWindow);
router.get('/exam-details', requireAdmin, getExamDetails);
router.put('/exam-details', requireAdmin, updateExamDetails);
router.get('/exam-details/:type', requireAdmin, getExamDetails);
router.put('/exam-details/:type', requireAdmin, updateExamDetails);
router.get('/school-exam-timetable', requireAdmin, getSchoolExamTimetable);
router.put('/school-exam-timetable', requireAdmin, saveSchoolExamTimetable);
router.get('/school-exam-timetable/:level', requireAdmin, getSchoolExamTimetable);
router.put('/school-exam-timetable/:level', requireAdmin, saveSchoolExamTimetable);
router.get('/staff/count', requireAdmin, getStaffAccountCount);
router.get('/staff', requireAdmin, getStaffAccounts);
router.post('/staff', requireAdmin, uploadStaffPhoto, createStaffAccount);
router.get('/staff/:id/photo', requireAdmin, getStaffPhoto);
router.post('/staff/:id/resend-invitation', requireAdmin, resendStaffInvitation);
router.patch('/staff/:id/status', requireAdmin, updateStaffStatus);
router.get('/students', requireAdmin, getManagedStudents);
router.patch('/students/:id', requireAdmin, updateManagedStudent);
router.patch('/students/:id/active', requireAdmin, setManagedStudentActive);
router.get('/fees', requireAdmin, getAdminFees);
router.get('/fees/receipts', requireAdmin, getAdminFeeReceipts);
router.get('/fees/receipts/:id/file', requireAdmin, getAdminFeeReceiptFile);
router.patch('/fees/receipts/:id', requireAdmin, reviewFeeReceipt);
router.put('/fees/account', requireAdmin, saveFeeAccount);
router.post('/fees', requireAdmin, createFee);
router.put('/fees/:id', requireAdmin, updateDraftFee);
router.post('/fees/:id/publish', requireAdmin, publishDraftFee);
router.delete('/fees/:id', requireAdmin, deleteDraftFee);
router.post('/fees/:id/archive', requireAdmin, archiveFee);

module.exports = router;
