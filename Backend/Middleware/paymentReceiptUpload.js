const multer = require('multer');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!['image/jpeg', 'image/png', 'application/pdf'].includes(file.mimetype)) {
      callback(new Error('Receipt must be a JPG, PNG, or PDF file.'));
      return;
    }
    callback(null, true);
  },
}).single('receipt');

const uploadPaymentReceipt = (req, res, next) => {
  upload(req, res, (error) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ message: 'Receipt must be 5 MB or smaller.' });
      return;
    }
    res.status(400).json({ message: error.message || 'Unable to upload the receipt.' });
  });
};

module.exports = uploadPaymentReceipt;
