import { supabaseAdmin } from '@/integrations/supabase/client.server';
import { VENDOR_PICTURE_BUCKET } from './vendor-pictures';

type RowWithPicture = { picture_path: string | null };

// The bucket is private: signed-in app screens receive temporary links, never public object URLs.
export async function signVendorPictures<T extends RowWithPicture>(rows: T[]): Promise<(T & { pictureUrl: string | null })[]> {
  const paths = rows.map(row => row.picture_path).filter((path): path is string => Boolean(path));
  if (paths.length === 0) return rows.map(row => ({ ...row, pictureUrl: null }));
  const { data, error } = await supabaseAdmin.storage.from(VENDOR_PICTURE_BUCKET).createSignedUrls(paths, 60 * 60);
  if (error) {
    console.error('Vendor picture links could not be created:', error.message);
    return rows.map(row => ({ ...row, pictureUrl: null }));
  }
  const urls = new Map<string, string>();
  for (const item of data) if (item.path && item.signedUrl) urls.set(item.path, item.signedUrl);
  return rows.map(row => ({ ...row, pictureUrl: row.picture_path ? urls.get(row.picture_path) ?? null : null }));
}
