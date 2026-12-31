/**
 * Image upload handling (multer, disk storage).
 *
 * Files are written under `uploads/<folder>/` with a generated name — the
 * original filename is never used on disk, because it is attacker-controlled
 * and could contain path separators or collide with an existing file. The
 * original is kept in `media_assets.original_name` for display only.
 *
 * Validation is deliberately twofold: multer's `fileFilter` checks the
 * declared MIME type (cheap, rejects most mistakes early) and the extension is
 * derived from our own allow-list rather than from the upload.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import env from '../config/env.js';
import { BadRequestError } from '../utils/errors.js';

const EXTENSION_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/avif': '.avif',
};

/** Ensure the destination directory exists before multer writes to it. */
function ensureFolder(folder) {
  const target = path.join(env.uploads.dir, folder);
  fs.mkdirSync(target, { recursive: true });
  return target;
}

/**
 * Build an upload middleware for a given subfolder.
 *
 * @param {'products'|'blog'|'media'} folder
 */
export function createUploader(folder = 'media') {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      try {
        cb(null, ensureFolder(folder));
      } catch (error) {
        cb(error);
      }
    },
    filename: (_req, file, cb) => {
      const extension = EXTENSION_BY_MIME[file.mimetype] ?? '.bin';
      const stamp = Date.now().toString(36);
      const random = crypto.randomBytes(6).toString('hex');
      cb(null, `${stamp}-${random}${extension}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: env.uploads.maxBytes, files: 10 },
    fileFilter: (_req, file, cb) => {
      if (!env.uploads.allowedMimeTypes.includes(file.mimetype)) {
        cb(new BadRequestError(`Unsupported file type "${file.mimetype}". Allowed: JPEG, PNG, WebP, GIF, AVIF.`));
        return;
      }
      cb(null, true);
    },
  });
}

/** Public URL for a stored file, e.g. /uploads/products/abc.jpg */
export function publicUrlFor(folder, filename) {
  return `${env.uploads.publicPath}/${folder}/${filename}`;
}

/** Remove a previously uploaded file; never throws if it is already gone. */
export function deleteUploadedFile(url) {
  if (!url || !url.startsWith(`${env.uploads.publicPath}/`)) return false;

  const relative = url.slice(env.uploads.publicPath.length + 1);
  const resolved = path.resolve(env.uploads.dir, relative);

  // Defence in depth: refuse anything that escapes the uploads directory.
  if (!resolved.startsWith(path.resolve(env.uploads.dir))) return false;

  try {
    fs.unlinkSync(resolved);
    return true;
  } catch {
    return false;
  }
}

export default { createUploader, publicUrlFor, deleteUploadedFile };
