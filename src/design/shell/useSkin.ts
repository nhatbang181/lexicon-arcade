import { useEffect, useState } from 'react';
import type {
  MotionGrammar,
  SkinFonts,
  SkinId,
  SkinModule,
  SkinSlots,
  SkinVoice,
} from '../../skins/_contract/types';
import { DEFAULT_MOTION, DEFAULT_VOICE } from '../../skins/_contract/defaults';
import { loadSkinModule } from '../../skins/_contract/registry';
import { useAtmosphere } from '../../app/providers/AtmosphereProvider';
import { setJuiceSkinProvider } from '../juice';

export interface ActiveSkinState {
  id: SkinId;
  module: SkinModule | null;
  voice: SkinVoice;
  motion: MotionGrammar;
  slots: SkinSlots;
  ready: boolean;
  /** True khi chưa có mô-đun đầy đủ hoặc chunk/asset lỗi -> dùng bản nhẹ mặc định an toàn. */
  fallbackLite: boolean;
}

const loadedFontKeys = new Set<string>();
const moduleMemoryCache = new Map<SkinId, SkinModule | null>();

function normalizeBaseUrl(): string {
  const base = import.meta.env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

function buildFontUrl(src: string, basePath?: string): string {
  if (/^(?:https?:)?\/\//.test(src) || src.startsWith('data:')) {
    return src;
  }
  const base = normalizeBaseUrl();
  if (src.startsWith('/')) {
    return `${base}${src.replace(/^\/+/, '')}`;
  }
  const prefix = basePath ? `${basePath.replace(/^\/+/, '').replace(/\/?$/, '/')}` : '';
  return `${base}${prefix}${src.replace(/^\/+/, '')}`;
}

/**
 * Nạp lười các kiểu chữ của skin qua FontFace (không chặn hiển thị, tự bỏ qua khi lỗi mạng).
 */
export async function loadSkinFonts(
  fonts: SkinFonts | undefined | null,
  basePath?: string,
): Promise<number> {
  if (!fonts || !Array.isArray(fonts.faces) || fonts.faces.length === 0) return 0;
  if (typeof FontFace === 'undefined' || typeof document === 'undefined' || !document.fonts) {
    return 0;
  }

  let loadedCount = 0;
  await Promise.all(
    fonts.faces.map(async (face) => {
      const key = `${face.family}|${face.weight}|${face.style ?? 'normal'}|${face.src}`;
      if (loadedFontKeys.has(key)) return;
      loadedFontKeys.add(key);
      try {
        const url = buildFontUrl(face.src, basePath);
        const ff = new FontFace(face.family, `url("${url}") format("woff2")`, {
          weight: face.weight,
          style: face.style ?? 'normal',
          unicodeRange: face.unicodeRange,
          display: 'swap',
        });
        const readyFace = await ff.load();
        document.fonts.add(readyFace);
        loadedCount += 1;
      } catch {
        // Rơi về font mặc định an toàn nếu tệp chữ chưa có hoặc ngoại tuyến
        loadedFontKeys.delete(key);
      }
    }),
  );
  return loadedCount;
}

/**
 * Tải trước nhẹ CSS + mô-đun + kiểu chữ của skin (khi di chuột hoặc nhấn giữ ở SkinPicker).
 */
export async function prefetchSkin(id: SkinId): Promise<SkinModule | null> {
  try {
    const mod = await loadSkinModule(id);
    moduleMemoryCache.set(id, mod);
    if (mod?.fonts) {
      void loadSkinFonts(mod.fonts, mod.assets?.basePath);
    }
    return mod;
  } catch {
    return null;
  }
}

export function resetSkinLoaderCacheForTests(): void {
  loadedFontKeys.clear();
  moduleMemoryCache.clear();
}

export function useSkin(): ActiveSkinState {
  const { effectiveAtmosphere } = useAtmosphere();
  const [state, setState] = useState<{
    id: SkinId;
    module: SkinModule | null;
    ready: boolean;
  }>(() => ({
    id: effectiveAtmosphere,
    module: moduleMemoryCache.get(effectiveAtmosphere) ?? null,
    ready: moduleMemoryCache.has(effectiveAtmosphere),
  }));

  useEffect(() => {
    let active = true;
    const cached = moduleMemoryCache.get(effectiveAtmosphere);
    if (moduleMemoryCache.has(effectiveAtmosphere)) {
      setState({ id: effectiveAtmosphere, module: cached ?? null, ready: true });
      setJuiceSkinProvider(() => cached ?? null);
      if (cached?.fonts) {
        void loadSkinFonts(cached.fonts, cached.assets?.basePath);
      }
      return;
    }

    setState({ id: effectiveAtmosphere, module: null, ready: false });
    void loadSkinModule(effectiveAtmosphere)
      .then((mod) => {
        if (!active) return;
        moduleMemoryCache.set(effectiveAtmosphere, mod);
        setState({ id: effectiveAtmosphere, module: mod, ready: true });
        setJuiceSkinProvider(() => mod);
        if (mod?.fonts) {
          void loadSkinFonts(mod.fonts, mod.assets?.basePath);
        }
      })
      .catch(() => {
        if (!active) return;
        moduleMemoryCache.set(effectiveAtmosphere, null);
        setState({ id: effectiveAtmosphere, module: null, ready: true });
        setJuiceSkinProvider(() => null);
      });

    return () => {
      active = false;
    };
  }, [effectiveAtmosphere]);

  const mod = state.id === effectiveAtmosphere ? state.module : null;
  return {
    id: effectiveAtmosphere,
    module: mod,
    voice: mod?.voice ?? DEFAULT_VOICE,
    motion: mod?.motion ?? DEFAULT_MOTION,
    slots: mod?.slots ?? {},
    ready: state.id === effectiveAtmosphere && state.ready,
    fallbackLite: mod === null,
  };
}
