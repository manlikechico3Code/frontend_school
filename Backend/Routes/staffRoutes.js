const express = require('express');
const {
  addStaffClass,
  completeStaffInvitation,
  getCurrentStaff,
  getCurrentStaffPhoto,
  getStaffSchoolExamTimetable,
  loginStaff,
  logoutStaff,
  verifyStaffInvitation,
} = require('../Controllers/staffController');
const requireStaff = require('../Middleware/staffAuthMiddleware');
const {
  deleteStaffTeachingPlan,
  getStaffTeachingPlans,
  publishStaffTeachingPlan,
  saveStaffTeachingPlan,
} = require('../Controllers/staffTeachingPlanController');
const {
  getStaffClassResults,
  publishStudentResult,
} = require('../Controllers/studentResultController');

const router = express.Router();

router.post('/login', loginStaff);
router.post('/setup/verify', verifyStaffInvitation);
router.post('/setup/complete', completeStaffInvitation);
router.get('/me', requireStaff, getCurrentStaff);
router.get('/me/photo', requireStaff, getCurrentStaffPhoto);
router.post('/classes', requireStaff, addStaffClass);
router.get('/school-exam-timetable', requireStaff, getStaffSchoolExamTimetable);
router.get('/teaching-plans', requireStaff, getStaffTeachingPlans);
router.put('/teaching-plans', requireStaff, saveStaffTeachingPlan);
router.post('/teaching-plans/:id/publish', requireStaff, publishStaffTeachingPlan);
router.delete('/teaching-plans/:id', requireStaff, deleteStaffTeachingPlan);
router.get('/results', requireStaff, getStaffClassResults);
router.post('/results/publish', requireStaff, publishStudentResult);
router.post('/logout', requireStaff, logoutStaff);

module.exports = router;
