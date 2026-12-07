import multer from 'multer';

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

// Multer reads the uploaded file into memory (req.file.buffer). The size limit
// is enforced while the file streams in, so an oversized upload is cut off early.
// The file type is checked later by looking at the file's bytes
// (services/storage.service.js).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
});

// Expects the file in a form field named "image".
export const uploadImage = upload.single('image');
