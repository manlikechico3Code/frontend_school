const express = require('express');
const {
  getAdmissions,
  getAdmissionsWindowStatus,
  createAdmission,
  updateAdmissionStatus,
} = require('../Controllers/admissionController');
const requireAdmin = require('../Middleware/adminAuthMiddleware');

const router = express.Router();

router.get('/', requireAdmin, getAdmissions);
router.get('/window', getAdmissionsWindowStatus);
router.post('/', createAdmission);
router.patch('/:id/status', requireAdmin, updateAdmissionStatus);

module.exports = router;