import type { DispatchCategoryId } from '@tram-dan-sinh/shared';

const DEVICE_STORAGE_KEY = 'tramds_v3_device_hash';
const MEMORY_PREFIX = 'tramds_v3_fav_provider_';

export function getOrCreateDeviceHash(): string {
  if (typeof window === 'undefined') return 'ssr-device-hash';
  try {
    const existing = window.localStorage.getItem(DEVICE_STORAGE_KEY);
    if (existing && existing.length >= 12) return existing;
    const generated = `tds3-${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
    window.localStorage.setItem(DEVICE_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'tds3-anon-fallback';
  }
}

export interface PreferredProviderMemory {
  providerId: string;
  providerName: string;
  savedAt: string;
}

export function savePreferredProviderMemory(
  category: DispatchCategoryId,
  memory: PreferredProviderMemory,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${MEMORY_PREFIX}${category}`, JSON.stringify(memory));
  } catch {
    // Ignore storage errors
  }
}

export function getPreferredProviderMemory(
  category: DispatchCategoryId,
): PreferredProviderMemory | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`${MEMORY_PREFIX}${category}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PreferredProviderMemory;
    return parsed?.providerId ? parsed : null;
  } catch {
    return null;
  }
}

export function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export function formatDistanceVi(meters?: number): string {
  if (meters === undefined || !Number.isFinite(meters)) return 'Gần bạn';
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') return reject(new Error('Không đọc được dữ liệu âm thanh.'));
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Lỗi đọc file ghi âm.'));
    reader.readAsDataURL(blob);
  });
}
