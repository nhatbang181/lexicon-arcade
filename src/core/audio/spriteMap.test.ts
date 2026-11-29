import { afterEach, describe, expect, it } from 'vitest';
import { getSpriteClip, loadSpriteMap, setSpriteManifestForTest } from './spriteMap';

describe('OPT-6 sprite map', () => {
  afterEach(() => setSpriteManifestForTest(null));

  it('tra clip theo đường dẫn vocab', async () => {
    const fetchImpl = (async () =>
      new Response(
        JSON.stringify({
          version: 1,
          sprites: ['audio/sprites/vocab-000.mp3'],
          map: { 'audio/vocab/abandon.uk.mp3': [0, 1.128, 1.79] },
        }),
        { headers: { 'content-type': 'application/json' } },
      )) as typeof fetch;
    await loadSpriteMap(fetchImpl, '/');
    expect(getSpriteClip('audio/vocab/abandon.uk.mp3')).toEqual({
      spritePath: 'audio/sprites/vocab-000.mp3',
      start: 1.128,
      end: 1.79,
    });
    expect(getSpriteClip('/audio/vocab/abandon.uk.mp3')?.start).toBe(1.128);
    expect(getSpriteClip('audio/vocab/missing.uk.mp3')).toBeNull();
  });

  it('không có map (404/HTML) ⇒ null, dùng file lẻ', async () => {
    const fetchImpl = (async () => new Response('<html>', { headers: { 'content-type': 'text/html' } })) as typeof fetch;
    expect(await loadSpriteMap(fetchImpl, '/')).toBeNull();
    expect(getSpriteClip('audio/vocab/abandon.uk.mp3')).toBeNull();
  });
});
