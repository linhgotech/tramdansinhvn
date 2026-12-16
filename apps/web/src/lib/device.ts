const DEVICE_HASH_KEY = 'tramds_device_hash_v1';

export function getOrCreateDeviceHash(): string {
  if (typeof window === 'undefined') {
    return 'ssr_anonymous_device_0001';
  }
  const existing = window.localStorage.getItem(DEVICE_HASH_KEY);
  if (existing && /^[a-zA-Z0-9_-]{16,128}$/.test(existing)) {
    return existing;
  }

  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
  const generated = `tds_${randomPart}`;
  window.localStorage.setItem(DEVICE_HASH_KEY, generated);
  return generated;
}

export function formatDistanceVi(meters?: number): string {
  if (meters === undefined || meters === null || Number.isNaN(meters)) return 'Gần bạn';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatPriceVnd(amount: number): string {
  if (amount >= 1_000_000) {
    const tr = amount / 1_000_000;
    return `${Number.isInteger(tr) ? tr : tr.toFixed(1)}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}đ`;
}

export function formatPriceRange(min: number, max: number, unit: string): string {
  return `${formatPriceVnd(min)} – ${formatPriceVnd(max)} ${unit}`;
}

export function formatRelativeTimeVi(isoDate: string): string {
  const diffMins = Math.max(0, Math.round((Date.now() - new Date(isoDate).getTime()) / 60_000));
  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;
  const hours = Math.floor(diffMins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}
