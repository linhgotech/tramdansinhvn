const DEVICE_HASH_KEY = 'tramds_v2_device_hash';

export function getOrCreateDeviceHash(): string {
  if (typeof window === 'undefined') return 'ssr_anonymous_device_v2';
  const existing = window.localStorage.getItem(DEVICE_HASH_KEY);
  if (existing && /^[a-zA-Z0-9_-]{16,128}$/.test(existing)) return existing;
  const rnd =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
  const generated = `tdsv2_${rnd}`;
  window.localStorage.setItem(DEVICE_HASH_KEY, generated);
  return generated;
}

export function formatDistanceVi(meters?: number): string {
  if (meters === undefined || meters === null || Number.isNaN(meters)) return 'Gần bạn';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatVndCompact(amount: number): string {
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)}tr`;
  }
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}k`;
  return `${amount}đ`;
}

export function formatPriceRange(min: number, max: number): string {
  if (min === 0 && max === 0) return 'Thỏa thuận minh bạch';
  return `${formatVndCompact(min)} – ${formatVndCompact(max)}`;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] ?? '' : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Không thể mã hóa đoạn ghi âm.'));
    reader.readAsDataURL(blob);
  });
}
