import { z } from 'zod';

export const VENDOR_PICTURE_BUCKET = 'vendor-pictures';
export const VENDOR_PICTURE_MAX_BYTES = 5 * 1024 * 1024;
export const VENDOR_PICTURE_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;
export const VENDOR_PICTURE_ACCEPT = Object.keys(VENDOR_PICTURE_EXTENSIONS).join(',');
const uuid = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const uuidPattern = new RegExp(`^${uuid}$`, 'i');
export const vendorPicturePathSchema = z.string().regex(new RegExp(`^${uuid}/${uuid}\\.(jpg|png|webp)$`));

export function vendorPictureError(file: { type: string; size: number } | null): string | null {
  if (!file) return null;
  if (!Object.hasOwn(VENDOR_PICTURE_EXTENSIONS, file.type)) return 'Choose a PNG, JPEG or WebP picture.';
  if (!Number.isFinite(file.size) || file.size <= 0) return 'That picture is empty. Choose another file.';
  if (file.size > VENDOR_PICTURE_MAX_BYTES) return 'The picture must be 5 MB or smaller.';
  return null;
}

export function makeVendorPicturePath(userId: string, file: { type: string }, objectId: string): string {
  const extension = Object.hasOwn(VENDOR_PICTURE_EXTENSIONS, file.type) ? VENDOR_PICTURE_EXTENSIONS[file.type as keyof typeof VENDOR_PICTURE_EXTENSIONS] : undefined;
  if (!uuidPattern.test(userId) || !uuidPattern.test(objectId) || !extension) throw new Error('Invalid vendor picture details.');
  return `${userId.toLowerCase()}/${objectId.toLowerCase()}.${extension}`;
}

export function vendorPictureBelongsTo(path: string, userId: string): boolean {
  return vendorPicturePathSchema.safeParse(path).success && path.startsWith(`${userId.toLowerCase()}/`);
}
