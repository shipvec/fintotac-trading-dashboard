import { describe, expect, it } from 'vitest';
import { makeVendorPicturePath, vendorPictureBelongsTo, vendorPictureError, vendorPicturePathSchema, VENDOR_PICTURE_MAX_BYTES } from '@/lib/vendor-pictures';

const userId = '4ef5e08a-2415-40b2-be92-ca7994c250e2';
const objectId = '0e2a1d64-1694-4f24-9f47-c534d8b72799';
describe('vendor pictures', () => {
  it('allows an omitted picture and supported images within the size limit', () => {
    expect(vendorPictureError(null)).toBeNull();
    expect(vendorPictureError({ type: 'image/jpeg', size: VENDOR_PICTURE_MAX_BYTES })).toBeNull();
    expect(vendorPictureError({ type: 'image/png', size: 1000 })).toBeNull();
    expect(vendorPictureError({ type: 'image/webp', size: 1000 })).toBeNull();
  });
  it('rejects unsupported, empty and oversized files', () => {
    expect(vendorPictureError({ type: 'image/svg+xml', size: 1000 })).toMatch(/PNG, JPEG or WebP/);
    expect(vendorPictureError({ type: 'image/png', size: 0 })).toMatch(/empty/);
    expect(vendorPictureError({ type: 'image/png', size: VENDOR_PICTURE_MAX_BYTES + 1 })).toMatch(/5 MB/);
  });
  it('stores each picture under the uploading admin and a new object id', () => {
    const path = makeVendorPicturePath(userId, { type: 'image/jpeg' }, objectId);
    expect(path).toBe(`${userId}/${objectId}.jpg`);
    expect(vendorPictureBelongsTo(path, userId)).toBe(true);
    expect(vendorPictureBelongsTo(path, objectId)).toBe(false);
  });
  it('rejects paths outside the admin folder structure', () => {
    expect(vendorPicturePathSchema.safeParse(`../${objectId}.png`).success).toBe(false);
    expect(vendorPicturePathSchema.safeParse(`${userId}/${objectId}.svg`).success).toBe(false);
  });
});
