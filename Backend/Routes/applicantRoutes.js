const express = require('express');
const {
  getApplicantNotifications,
  getApplicantFees,
  getCurrentApplicant,
  loginApplicant,
  logoutApplicant,
  markApplicantNotificationsRead,
} = require('../Controllers/applicantController');
const requireApplicant = require('../Middleware/applicantAuthMiddleware');
const uploadPaymentReceipt = require('../Middleware/paymentReceiptUpload');
const { submitFeeReceipt } = require('../Controllers/feePaymentController');
const { getApplicantSchemeOfWork } = require('../Controllers/applicantSchemeOfWorkController');
const { getApplicantResults } = require('../Controllers/studentResultController');

const router = express.Router();

router.post('/login', loginApplicant);
router.get('/me', requireApplicant, getCurrentApplicant);
router.get('/notifications', requireApplicant, getApplicantNotifications);
router.get('/fees', requireApplicant, getApplicantFees);
router.post('/fees/:feeId/receipt', requireApplicant, uploadPaymentReceipt, submitFeeReceipt);
router.get('/scheme-of-work', requireApplicant, getApplicantSchemeOfWork);
router.get('/results', requireApplicant, getApplicantResults);
router.post('/notifications/read', requireApplicant, markApplicantNotificationsRead);
router.post('/logout', logoutApplicant);

module.exports = router;
