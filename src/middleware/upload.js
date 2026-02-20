const multer = require('multer');
const path = require('path');

/* ===============================
   CONSTANTS
================================ */

const ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
];

const ALLOWED_EXTENSIONS = [
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.pdf',
];

/* ===============================
   FILE FILTER
================================ */

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();

  if (
    !ALLOWED_MIME_TYPES.includes(file.mimetype) ||
    !ALLOWED_EXTENSIONS.includes(ext)
  ) {
    const error = new Error('Invalid file type. Only images and PDF allowed.');
    error.statusCode = 400;
    return cb(error, false);
  }

  cb(null, true);
};

/* ===============================
   MULTER CONFIG
================================ */

const upload = multer({
  storage: multer.memoryStorage(), // Better for Cloudinary streaming
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB (mobile friendly)
    files: 5,
  },
  fileFilter,
});

module.exports = upload;
