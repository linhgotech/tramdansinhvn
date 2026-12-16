import { TRAMDS_STORAGE } from '@tram-dan-sinh/shared';

export interface CompressedImageResult {
  blob: Blob;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('Trình duyệt không hỗ trợ xuất ảnh nén.'));
        else resolve(blob);
      },
      mime,
      quality,
    );
  });
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Client-side Canvas API WebP compression guaranteeing output <= 120KB
 * before uploading to Supabase Storage (Free Tier 1GB protection).
 */
export async function compressImageToWebpUnder120KB(
  file: File,
  maxBytes: number = TRAMDS_STORAGE.MAX_IMAGE_BYTES,
): Promise<CompressedImageResult> {
  const img = await loadImage(file);
  const dimensionSteps = [1080, 860, 680, 520];
  const qualitySteps = [0.78, 0.66, 0.54, 0.42, 0.32];

  let bestBlob: Blob | null = null;
  let finalWidth = img.naturalWidth;
  let finalHeight = img.naturalHeight;

  for (const maxDim of dimensionSteps) {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Không thể khởi tạo Canvas 2D để nén ảnh.');

    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of qualitySteps) {
      let blob = await canvasToBlob(canvas, 'image/webp', quality);
      // Graceful fallback for rare older browsers that return image/png when webp unsupported
      if (blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      }

      bestBlob = blob;
      finalWidth = width;
      finalHeight = height;

      if (blob.size <= maxBytes) {
        return {
          blob,
          previewUrl: URL.createObjectURL(blob),
          originalBytes: file.size,
          compressedBytes: blob.size,
          width,
          height,
        };
      }
    }
  }

  if (!bestBlob || bestBlob.size > maxBytes) {
    throw new Error('Ảnh quá lớn không thể nén xuống dưới 120KB. Vui lòng chọn ảnh khác.');
  }

  return {
    blob: bestBlob,
    previewUrl: URL.createObjectURL(bestBlob),
    originalBytes: file.size,
    compressedBytes: bestBlob.size,
    width: finalWidth,
    height: finalHeight,
  };
}
