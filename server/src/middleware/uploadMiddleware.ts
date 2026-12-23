import multer from 'multer';
import path from 'path';

const storage = multer.memoryStorage(); // Store in memory for PDF parsing

const allowedMimes = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

const fileFilter = (_req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const extname = /\.(pdf|doc|docx)$/i.test(path.extname(file.originalname));
  const mimetype = allowedMimes.includes(file.mimetype);

  if (extname && mimetype) {
    cb(null, true);
  } else {
    // A 400 for the client, not a 500: choosing the wrong file type is not a server fault.
    cb(Object.assign(new Error('Only PDF, DOC, and DOCX files are allowed'), { statusCode: 400 }));
  }
};

const upload = multer({
  storage,
  limits: { fileSize: 1 * 1024 * 1024, files: 1, fields: 10, fieldSize: 20 * 1024 }, // 1MB, one file, few small fields
  fileFilter,
});

export default upload;
