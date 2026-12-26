const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { env } = require('../config/env');
const { AppError } = require('./errorHandler');

if (!fs.existsSync(env.uploadsDir)) {
  fs.mkdirSync(env.uploadsDir, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.md',
  '.png',
  '.jpg',
  '.jpeg',
  '.zip',
  '.ppt',
  '.pptx',
  '.csv',
  '.xlsx',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, env.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
    cb(null, unique);
  },
});

const fileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      new AppError(
        400,
        `Unsupported file type (${ext || 'unknown'}). Allowed: PDF, DOC/DOCX, PPT/PPTX, XLSX/CSV, TXT/MD, PNG/JPG, ZIP.`
      )
    );
  }
  cb(null, true);
};

const assignmentUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.maxUploadBytes,
  },
});

module.exports = { assignmentUpload };
