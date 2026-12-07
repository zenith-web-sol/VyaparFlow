import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

// Where product images live.
//  - CLOUDINARY_URL set -> Cloudinary (production).
//  - otherwise          -> a folder on this server (development), served at /uploads.

export const uploadRoot = path.resolve(env.UPLOAD_DIR);
const useCloudinary = Boolean(env.CLOUDINARY_URL);

// The browser tells us the file type, but a client can lie, so we look at the
// first bytes of the file (its "magic number") instead.
export function detectImageType(buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
    buffer.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

let cloudinaryPromise;
// Loaded only when used, so local development works without the package configured.
const getCloudinary = () => (cloudinaryPromise ??= import('cloudinary').then((module) => module.v2));

// Returns { url, publicId, provider }.
export async function saveImage(buffer, { businessId, folder }) {
  const extension = detectImageType(buffer);
  if (!extension) throw ApiError.badRequest('Upload a JPG, PNG or WebP image');

  if (useCloudinary) {
    const cloudinary = await getCloudinary();
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { folder: `vyaparflow/${businessId}/${folder}`, resource_type: 'image' },
          (error, uploaded) => (error ? reject(error) : resolve(uploaded))
        )
        .end(buffer);
    });
    return { url: result.secure_url, publicId: result.public_id, provider: 'cloudinary' };
  }

  // The file name is generated here. The user's own file name is never used.
  const relative = `${businessId}/${folder}/${randomUUID()}.${extension}`;
  const target = path.join(uploadRoot, relative);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer);
  return { url: `${env.publicApiUrl}/uploads/${relative}`, publicId: relative, provider: 'local' };
}

// Best effort: a leftover file is not worth failing the request over.
export async function deleteImage(image) {
  if (!image) return;
  try {
    if (image.provider === 'cloudinary') {
      const cloudinary = await getCloudinary();
      await cloudinary.uploader.destroy(image.publicId);
    } else {
      const target = path.resolve(uploadRoot, image.publicId);
      if (target.startsWith(uploadRoot + path.sep)) await fs.unlink(target);
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') console.warn('Could not delete image:', error.message);
  }
}
