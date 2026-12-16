import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { TRAMDS_STORAGE } from '@tram-dan-sinh/shared';

let cachedClient: SupabaseClient | null = null;

export function getPublicSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey || url.includes('YOUR_PROJECT_REF')) {
    return null;
  }
  if (!cachedClient) {
    cachedClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return cachedClient;
}

export async function uploadIncidentWebpImage(
  blob: Blob,
): Promise<{ imageUrl: string; imagePath: string } | null> {
  if (blob.size > TRAMDS_STORAGE.MAX_IMAGE_BYTES) {
    throw new Error('Ảnh sau khi nén vẫn vượt quá giới hạn 120KB.');
  }

  const supabase = getPublicSupabaseClient();
  if (!supabase) {
    return null;
  }

  const today = new Date().toISOString().slice(0, 10);
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `reports/${today}/${id}.webp`;

  const { error } = await supabase.storage
    .from(TRAMDS_STORAGE.INCIDENTS_BUCKET)
    .upload(path, blob, {
      contentType: 'image/webp',
      cacheControl: '604800',
      upsert: false,
    });

  if (error) {
    throw new Error('Không thể tải ảnh hiện trường lên máy chủ lưu trữ.');
  }

  const { data } = supabase.storage
    .from(TRAMDS_STORAGE.INCIDENTS_BUCKET)
    .getPublicUrl(path);

  return { imageUrl: data.publicUrl, imagePath: path };
}
