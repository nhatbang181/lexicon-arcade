import { describe, expect, it } from 'vitest';
import {
  compressImageBlob,
  computeScaledDimensions,
  IMAGE_MAX_BYTES,
  IMAGE_MAX_EDGE_PX,
} from './imageCompress';

describe('BV-05 · imageCompress: <= 640px, WebP 0.78 <= 80 KB, fallback JPEG', () => {
  it('scales dimensions down to <= 640px preserving aspect ratio without upscaling', () => {
    expect(computeScaledDimensions(1920, 1080, IMAGE_MAX_EDGE_PX)).toEqual({ width: 640, height: 360 });
    expect(computeScaledDimensions(1080, 1920, IMAGE_MAX_EDGE_PX)).toEqual({ width: 360, height: 640 });
    expect(computeScaledDimensions(400, 300, IMAGE_MAX_EDGE_PX)).toEqual({ width: 400, height: 300 });
  });

  it('compresses to WebP <= 80 KB and steps down quality when needed', async () => {
    const input = new Blob([new Uint8Array(500_000)], { type: 'image/png' });
    const res = await compressImageBlob(input, {
      decodeImage: async () => ({
        width: 1280,
        height: 800,
        source: {} as CanvasImageSource,
      }),
      encoder: {
        encode: async (_src, _w, _h, mimeType, quality) => {
          const size = quality > 0.7 ? 110_000 : 45_000;
          return new Blob([new Uint8Array(size)], { type: mimeType });
        },
      },
    });

    expect(res.mimeType).toBe('image/webp');
    expect(res.width).toBe(640);
    expect(res.height).toBe(400);
    expect(res.bytes).toBeLessThanOrEqual(IMAGE_MAX_BYTES);
    expect(res.qualityUsed).toBeLessThan(0.78);
  });

  it('falls back to image/jpeg when browser canvas does not support image/webp', async () => {
    const input = new Blob([new Uint8Array(200_000)], { type: 'image/png' });
    const res = await compressImageBlob(input, {
      decodeImage: async () => ({
        width: 800,
        height: 600,
        source: {} as CanvasImageSource,
      }),
      encoder: {
        encode: async (_src, _w, _h, mimeType) => {
          if (mimeType === 'image/webp') {
            // Simulate Safari/older browser returning image/png instead of image/webp
            return new Blob([new Uint8Array(90_000)], { type: 'image/png' });
          }
          return new Blob([new Uint8Array(40_000)], { type: 'image/jpeg' });
        },
      },
    });

    expect(res.mimeType).toBe('image/jpeg');
    expect(res.bytes).toBeLessThanOrEqual(IMAGE_MAX_BYTES);
  });
});
