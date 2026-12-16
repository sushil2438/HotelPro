import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { v2 as cloudinary } from 'cloudinary';
import { AppError } from '../utils/AppError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');
export const ROOM_UPLOADS_DIR = path.join(UPLOADS_ROOT, 'rooms');

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXT_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

export function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

const diskStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(ROOM_UPLOADS_DIR, { recursive: true });
    cb(null, ROOM_UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = EXT_MAP[file.mimetype] || '.jpg';
    const base =
      path
        .basename(file.originalname, path.extname(file.originalname))
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-')
        .slice(0, 40) || 'room';
    const suffix = crypto.randomBytes(4).toString('hex');
    cb(null, `${base}-${Date.now()}-${suffix}${ext}`);
  },
});

const memoryStorage = multer.memoryStorage();

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    return cb(new AppError('Only JPG, PNG, and WebP room images are allowed.', 400));
  }
  return cb(null, true);
}

const diskMulter = multer({
  storage: diskStorage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 6,
  },
});

const memoryMulter = multer({
  storage: memoryStorage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 6,
  },
});

/**
 * Dynamically selects memory storage (for Cloudinary) or local disk storage
 * so runtime env changes work seamlessly without server restarts.
 * On Vercel serverless functions, Cloudinary is required for new admin uploads because /var/task is read-only.
 */
export const uploadRoomImages = {
  array(fieldName, maxCount) {
    return (req, res, next) => {
      if (isCloudinaryConfigured()) {
        return memoryMulter.array(fieldName, maxCount)(req, res, next);
      }
      if (process.env.VERCEL === '1') {
        return memoryMulter.array(fieldName, maxCount)(req, res, (err) => {
          if (err) return next(err);
          if ((req.files || []).length > 0) {
            return next(
              new AppError(
                'Persistent image storage requires CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET on Vercel.',
                503
              )
            );
          }
          return next();
        });
      }
      return diskMulter.array(fieldName, maxCount)(req, res, next);
    };
  },
};

function uploadBufferToCloudinary(file) {
  configureCloudinary();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'hotelpro/rooms',
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    stream.end(file.buffer);
  });
}

/**
 * Persists uploaded Multer files either to Cloudinary (when configured) or local disk.
 * Returns { urls: string[], uploadedCloudinaryIds: string[] }.
 */
export async function persistUploadedImages(files = []) {
  if (!files || files.length === 0) {
    return { urls: [], uploadedCloudinaryIds: [] };
  }

  if (isCloudinaryConfigured()) {
    const results = await Promise.all(files.map(uploadBufferToCloudinary));
    return {
      urls: results.map((r) => r.url),
      uploadedCloudinaryIds: results.map((r) => r.publicId),
    };
  }

  return {
    urls: files.map((file) => `/uploads/rooms/${file.filename}`),
    uploadedCloudinaryIds: [],
  };
}

export async function cleanupUploadedFiles(files = [], cloudinaryPublicIds = []) {
  for (const file of files) {
    if (file?.path && fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path);
      } catch {
        // Ignore cleanup failure
      }
    }
  }

  if (cloudinaryPublicIds.length > 0 && isCloudinaryConfigured()) {
    configureCloudinary();
    await Promise.allSettled(
      cloudinaryPublicIds.map((publicId) => cloudinary.uploader.destroy(publicId))
    );
  }
}
