const multer = require('multer');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!['image/jpeg', 'image/png'].includes(file.mimetype)) {
      callback(new Error('Passport photo must be a JPEG or PNG image.'));
      return;
    }
    callback(null, true);
  },
}).single('passportPhoto');

const uploadStaffPhoto = (req, res, next) => {
  upload(req, res, (error) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ message: 'Passport photo must be 2 MB or smaller.' });
      return;
    }
    res.status(400).json({ message: error.message || 'Unable to upload the passport photo.' });
  });
};

module.exports = uploadStaffPhoto;
