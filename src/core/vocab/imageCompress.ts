/**
 * Nén ảnh dán `Ctrl+V` ngay tại trình duyệt bằng `<canvas>` (`INV-VS-06`, `BV-05`):
 * - Cạnh dài tối đa `<= 640 px` (giữ tỉ lệ gốc, không phóng to).
 * - Ưu tiên `image/webp` chất lượng khởi đầu `0.78`, tự hạ chất lượng/kích thước để `<= 80 KB`.
 * - Fallback tự động sang `image/jpeg` nếu trình duyệt không hỗ trợ encode WebP.
 */

export const IMAGE_MAX_EDGE_PX = 640;
export const IMAGE_MAX_BYTES = 80 * 1024;
export const IMAGE_INITIAL_QUALITY = 0.78;

export interface ScaledDimensions {
  width: number;
  height: number;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxEdge: number = IMAGE_MAX_EDGE_PX,
): ScaledDimensions {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const longest = Math.max(safeW, safeH);
  if (longest <= maxEdge) {
    return { width: safeW, height: safeH };
  }
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

export interface DecodedImageSource {
  width: number;
  height: number;
  source: CanvasImageSource;
  cleanup?: () => void;
}

export interface CanvasEncoder {
  encode(
    source: CanvasImageSource,
    width: number,
    height: number,
    mimeType: 'image/webp' | 'image/jpeg',
    quality: number,
  ): Promise<Blob | null>;
}

export interface CompressImageOptions {
  maxEdge?: number;
  maxBytes?: number;
  initialQuality?: number;
  /** Cho phép inject bộ giải mã trong unit test Node/jsdom. */
  decodeImage?: (input: Blob) => Promise<DecodedImageSource>;
  /** Cho phép inject bộ encode `<canvas>` trong unit test Node/jsdom. */
  encoder?: CanvasEncoder;
}

export interface CompressImageResult {
  blob: Blob;
  mimeType: 'image/webp' | 'image/jpeg';
  width: number;
  height: number;
  bytes: number;
  qualityUsed: number;
}

async function defaultDecodeImage(input: Blob): Promise<DecodedImageSource> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(input);
    return {
      width: bitmap.width,
      height: bitmap.height,
      source: bitmap,
      cleanup: () => {
        try {
          bitmap.close();
        } catch {
          // ignore
        }
      },
    };
  }

  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof URL === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  }

  const objectUrl = URL.createObjectURL(input);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
      el.src = objectUrl;
    });
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      source: img,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

const defaultCanvasEncoder: CanvasEncoder = {
  async encode(source, width, height, mimeType, quality): Promise<Blob | null> {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, width, height);
    return new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    });
  },
};

export async function compressImageBlob(
  input: Blob,
  options: CompressImageOptions = {},
): Promise<CompressImageResult> {
  const maxEdge = options.maxEdge ?? IMAGE_MAX_EDGE_PX;
  const maxBytes = options.maxBytes ?? IMAGE_MAX_BYTES;
  const initialQuality = options.initialQuality ?? IMAGE_INITIAL_QUALITY;
  const decode = options.decodeImage ?? defaultDecodeImage;
  const encoder = options.encoder ?? defaultCanvasEncoder;

  const decoded = await decode(input);
  try {
    let dims = computeScaledDimensions(decoded.width, decoded.height, maxEdge);
    const qualitySteps = [initialQuality, 0.64, 0.5, 0.38].filter(
      (q, i, arr) => q > 0 && q <= 1 && arr.indexOf(q) === i,
    );

    const tryEncodeWithMime = async (
      mimeType: 'image/webp' | 'image/jpeg',
      w: number,
      h: number,
    ): Promise<CompressImageResult | null> => {
      let smallest: CompressImageResult | null = null;
      for (const q of qualitySteps) {
        const blob = await encoder.encode(decoded.source, w, h, mimeType, q);
        if (!blob) return null;
        // Nếu yêu cầu WebP nhưng trình duyệt trả về PNG/JPEG thì coi như không hỗ trợ WebP
        if (mimeType === 'image/webp' && blob.type && blob.type !== 'image/webp') {
          return null;
        }
        const candidate: CompressImageResult = {
          blob,
          mimeType,
          width: w,
          height: h,
          bytes: blob.size,
          qualityUsed: q,
        };
        if (!smallest || candidate.bytes < smallest.bytes) {
          smallest = candidate;
        }
        if (candidate.bytes <= maxBytes) {
          return candidate;
        }
      }
      return smallest;
    };

    let best: CompressImageResult | null = null;
    for (let scaleAttempt = 0; scaleAttempt < 3; scaleAttempt++) {
      const webpAttempt = await tryEncodeWithMime('image/webp', dims.width, dims.height);
      const attempt = webpAttempt ?? (await tryEncodeWithMime('image/jpeg', dims.width, dims.height));
      if (attempt && (!best || attempt.bytes < best.bytes)) {
        best = attempt;
      }
      if (best && best.bytes <= maxBytes) {
        return best;
      }
      // Giảm cạnh xuống 75% nếu ảnh quá phức tạp vẫn vượt 80 KB
      dims = {
        width: Math.max(64, Math.round(dims.width * 0.75)),
        height: Math.max(64, Math.round(dims.height * 0.75)),
      };
    }

    if (!best) {
      throw new Error('Không nén được ảnh trên thiết bị này.');
    }
    return best;
  } finally {
    decoded.cleanup?.();
  }
}

/** Chuyển Blob nén sang Data URL để hiển thị tức thì hoặc lưu tạm cục bộ. */
export async function blobToDataUrl(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(new Error('Không đọc được dữ liệu ảnh.'));
      reader.readAsDataURL(blob);
    });
  }
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  const mime = blob.type || 'image/webp';
  return `data:${mime};base64,${btoa(bin)}`;
}
