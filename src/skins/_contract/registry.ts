import type { SkinId, SkinModule } from './types';
import { SKIN_IDS, isSkinId } from './types';

export interface SkinLoaderEntry {
  readonly id: SkinId;
  /** Nạp lười stylesheet riêng của skin (giữ entry CSS nhẹ, tránh rò chuỗi cấm). */
  readonly loadCss: () => Promise<unknown>;
  /** Nạp lười mô-đun skin đầy đủ; giai đoạn GS0 trả null để rơi về mặc định an toàn. */
  readonly loadModule: () => Promise<SkinModule | null>;
}

type SkinModuleLoader = () => Promise<SkinModule | null>;

const customLoaders = new Map<SkinId, SkinModuleLoader>();
const loadedModuleCache = new Map<SkinId, SkinModule | null>();
const loadedCssCache = new Set<SkinId>();

const CSS_LOADERS: Readonly<Record<SkinId, () => Promise<unknown>>> = {
  standard: () => import('../standard/skin.css'),
  phonk: () => import('../phonk/skin.css'),
  lofi: () => import('../lofi/skin.css'),
  pixel: () => import('../pixel/skin.css'),
};

/**
 * Bảng ánh xạ nạp lười cho 4 skin (`standard`, `phonk`, `lofi`, `pixel`).
 * Ở chặng GS0 `loadModule` trỏ tới fallback an toàn (trả `null`) để chưa vỡ build
 * trước khi các làn tích hợp S5/S6 bổ sung `src/skins/<id>/index.ts`.
 */
export const SKIN_REGISTRY: Readonly<Record<SkinId, SkinLoaderEntry>> = {
  standard: {
    id: 'standard',
    loadCss: CSS_LOADERS.standard,
    loadModule: async () => {
      const override = customLoaders.get('standard');
      return override ? override() : null;
    },
  },
  phonk: {
    id: 'phonk',
    loadCss: CSS_LOADERS.phonk,
    loadModule: async () => {
      const override = customLoaders.get('phonk');
      return override ? override() : null;
    },
  },
  lofi: {
    id: 'lofi',
    loadCss: CSS_LOADERS.lofi,
    loadModule: async () => {
      const override = customLoaders.get('lofi');
      return override ? override() : null;
    },
  },
  pixel: {
    id: 'pixel',
    loadCss: CSS_LOADERS.pixel,
    loadModule: async () => {
      const override = customLoaders.get('pixel');
      return override ? override() : null;
    },
  },
};

export function listRegisteredSkinIds(): readonly SkinId[] {
  return SKIN_IDS;
}

/**
 * Đăng ký loader cho một skin cụ thể (dùng cho test hoặc gắn mô-đun ở chặng S5/S6).
 */
export function registerSkinLoader(id: SkinId, loader: SkinModuleLoader): void {
  customLoaders.set(id, loader);
  loadedModuleCache.delete(id);
}

/**
 * Xoá cache bộ nhớ của registry (chủ yếu cho kiểm thử đơn vị).
 */
export function resetSkinRegistryForTests(): void {
  customLoaders.clear();
  loadedModuleCache.clear();
  loadedCssCache.clear();
}

/**
 * Nạp lười stylesheet và mô-đun của skin theo mã định danh.
 * Tự động chuẩn hoá mã không hợp lệ về `'standard'` và không bao giờ ném lỗi làm sập ứng dụng.
 */
export async function loadSkinModule(
  id: SkinId | string,
  options?: { skipCss?: boolean },
): Promise<SkinModule | null> {
  const safeId: SkinId = isSkinId(id) ? id : 'standard';
  const entry = SKIN_REGISTRY[safeId];

  if (!options?.skipCss && !loadedCssCache.has(safeId)) {
    try {
      await entry.loadCss();
      loadedCssCache.add(safeId);
    } catch {
      // Giữ ứng dụng hoạt động bằng token phẳng trong tokens.css nếu nạp CSS lười thất bại
    }
  }

  if (loadedModuleCache.has(safeId)) {
    return loadedModuleCache.get(safeId) ?? null;
  }

  try {
    const mod = await entry.loadModule();
    loadedModuleCache.set(safeId, mod ?? null);
    return mod ?? null;
  } catch {
    loadedModuleCache.set(safeId, null);
    return null;
  }
}
