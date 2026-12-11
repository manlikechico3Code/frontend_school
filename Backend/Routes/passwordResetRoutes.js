const express = require('express');
const {
  confirmPasswordReset,
  requestPasswordReset,
  verifyPasswordResetCode,
} = require('../Controllers/passwordResetController');

const router = express.Router();

router.post('/request', requestPasswordReset);
router.post('/verify', verifyPasswordResetCode);
router.post('/confirm', confirmPasswordReset);

module.exports = router;
