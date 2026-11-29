import React, { useEffect, useRef, useState } from 'react';
import {
  Coffee,
  FileText,
  Gamepad2,
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sparkles,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import { useAtmosphere } from '../../app/providers/AtmosphereProvider';
import { ThemeAccentIcon } from './ThemeAccentIcon';
import {
  ATMOSPHERE_IDS,
  ATMOSPHERE_PRESETS,
  type AtmosphereId,
  type BeatMode,
  type NoiseColor,
  type SleepTimerMinutes,
} from './types';

const NOISE_OPTIONS: ReadonlyArray<{ id: NoiseColor; label: string }> = [
  { id: 'brown', label: 'Nâu' },
  { id: 'pink', label: 'Hồng' },
  { id: 'white', label: 'Trắng' },
];

const BEAT_OPTIONS: ReadonlyArray<{ id: BeatMode; label: string }> = [
  { id: 'off', label: 'Tắt' },
  { id: 'gamma40', label: '40 Hz' },
  { id: 'alpha10', label: '10 Hz' },
];

const SLEEP_OPTIONS: ReadonlyArray<{ value: SleepTimerMinutes; label: string }> = [
  { value: 0, label: 'Không hẹn' },
  { value: 25, label: '25 phút' },
  { value: 50, label: '50 phút' },
];

function fallbackEmblemIcon(id: AtmosphereId): React.ReactNode {
  switch (id) {
    case 'lofi':
      return <Coffee className="w-5 h-5" style={{ color: 'var(--color-writing)' }} />;
    case 'phonk':
      return <Zap className="w-5 h-5" style={{ color: 'var(--color-brand)' }} />;
    case 'pixel':
      return <Gamepad2 className="w-5 h-5" style={{ color: 'var(--color-brand)' }} />;
    case 'standard':
    default:
      return <FileText className="w-5 h-5" style={{ color: 'var(--color-text-dim)' }} />;
  }
}

interface SwitchRowProps {
  label: string;
  description?: string;
  checked: boolean;
  onToggle: () => void;
  testId?: string;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  label,
  description,
  checked,
  onToggle,
  testId,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    data-testid={testId}
    className="w-full min-h-[44px] px-3 py-2 rounded-[var(--radius-md)] border flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
    style={{
      backgroundColor: checked
        ? 'color-mix(in srgb, var(--color-info) 12%, var(--color-surface-2))'
        : 'var(--color-surface-2)',
      borderColor: checked ? 'var(--color-info)' : 'var(--color-border)',
    }}
  >
    <span className="min-w-0">
      <span className="block text-sm font-semibold leading-snug" style={{ color: 'var(--color-text)' }}>
        {label}
      </span>
      {description && (
        <span className="block text-xs leading-snug" style={{ color: 'var(--color-text-dim)' }}>
          {description}
        </span>
      )}
    </span>
    <span
      aria-hidden="true"
      className="w-11 h-6 rounded-full p-0.5 flex items-center shrink-0 transition-colors"
      style={{
        backgroundColor: checked ? 'var(--color-info)' : 'var(--color-border)',
        justifyContent: checked ? 'flex-end' : 'flex-start',
      }}
    >
      <span
        className="w-5 h-5 rounded-full block"
        style={{ backgroundColor: 'var(--color-surface)' }}
      />
    </span>
  </button>
);

/**
 * Ngăn kéo Không gian học dựng riêng với nền đặc 100% (--color-surface), không mờ kính:
 * - Máy tính: tấm trượt phải 360px không phủ tối toàn màn để nhìn trực tiếp bảng màu đổi ngay.
 * - Di động: ngăn dưới đáy cao tối đa 78dvh.
 * Gồm đúng 5 khối gọn gàng (hỗ trợ 4 sân chơi + Tiếng ồn tập trung dùng chung ở mọi sân).
 */
export const AtmosphereDrawer: React.FC = () => {
  const {
    prefs,
    effectiveAtmosphere,
    drawerOpen,
    closeDrawer,
    openSkinPicker,
    setAtmosphere,
    updatePrefs,
    canSoftwareVolume,
    isAudioPlaying,
    currentTrackTitle,
    togglePlay,
    nextTrack,
    prevTrack,
  } = useAtmosphere();

  const [showAdvancedNoise, setShowAdvancedNoise] = useState(false);
  const radioRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, closeDrawer]);

  if (!drawerOpen) return null;

  const activePreset = ATMOSPHERE_PRESETS[effectiveAtmosphere];

  const handleRadioKeyDown = (idx: number, e: React.KeyboardEvent<HTMLButtonElement>) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (idx + 1) % ATMOSPHERE_IDS.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (idx - 1 + ATMOSPHERE_IDS.length) % ATMOSPHERE_IDS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = ATMOSPHERE_IDS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const targetId = ATMOSPHERE_IDS[nextIdx];
      setAtmosphere(targetId);
      radioRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <>
      {/* Nền tối chỉ dùng trên màn hình nhỏ (<1024px); màn hình rộng giữ mở thoáng không phủ tối */}
      <div
        aria-hidden="true"
        onClick={closeDrawer}
        data-testid="atmosphere-drawer-backdrop"
        className="fixed inset-0 lg:hidden"
        style={{
          zIndex: 54,
          backgroundColor: 'var(--color-backdrop)',
        }}
      />

      <aside
        role="dialog"
        aria-label="Không gian học"
        data-testid="atmosphere-drawer"
        className="fixed inset-x-0 bottom-0 max-h-[78dvh] rounded-t-[var(--radius-lg)] border-t lg:inset-x-auto lg:top-0 lg:right-0 lg:bottom-0 lg:max-h-none lg:w-[360px] lg:max-w-[92vw] lg:rounded-none lg:border-t-0 lg:border-l flex flex-col"
        style={{
          zIndex: 55,
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          color: 'var(--color-text)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Thanh tiêu đề ngăn kéo */}
        <div
          className="flex items-center justify-between gap-2 px-4 py-3 border-b shrink-0"
          style={{ borderColor: 'var(--color-border)' }}
        >
          <div className="min-w-0">
            <h2 className="text-base font-bold leading-tight" style={{ color: 'var(--color-text)' }}>
              Không gian học
            </h2>
            <p className="text-xs truncate" style={{ color: 'var(--color-text-dim)' }}>
              {activePreset.name} · {activePreset.tagline}
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Đóng Không gian học"
            data-testid="atmosphere-drawer-close"
            className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--color-surface-2)',
              borderColor: 'var(--color-border)',
              color: 'var(--color-text-dim)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nội dung cuộn gồm đúng 5 khối */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {/* Khối 1: Chọn 4 sân chơi (liên kết sang SkinPicker xem trước 3 giây + chọn nhanh) */}
          <section className="space-y-2.5" data-testid="atmosphere-block-spaces">
            <button
              type="button"
              onClick={openSkinPicker}
              data-ui="btn-primary"
              data-testid="atmosphere-open-skin-picker"
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[var(--radius-md)] border flex items-center justify-between gap-2 text-sm font-bold cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--color-brand)',
                borderColor: 'var(--color-brand)',
                color: 'var(--color-on-accent)',
              }}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Chọn không gian học (xem trước 3 giây)</span>
              </span>
              <span className="text-xs opacity-90 shrink-0">{activePreset.name}</span>
            </button>
            <div
              role="radiogroup"
              aria-label="Chọn không gian học"
              className="grid grid-cols-1 gap-2"
            >
              {ATMOSPHERE_IDS.map((id, idx) => {
                const preset = ATMOSPHERE_PRESETS[id];
                const selected = prefs.atmosphere === id;
                return (
                  <button
                    key={id}
                    ref={(el) => {
                      radioRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    tabIndex={selected ? 0 : -1}
                    data-atmosphere={id}
                    data-testid={`atmosphere-option-${id}`}
                    onClick={() => setAtmosphere(id)}
                    onKeyDown={(e) => handleRadioKeyDown(idx, e)}
                    className="w-full min-h-[56px] p-2.5 rounded-[var(--radius-md)] border flex items-center gap-3 text-left cursor-pointer transition-colors"
                    style={{
                      backgroundColor: selected
                        ? 'color-mix(in srgb, var(--color-info) 14%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                      borderColor: selected ? 'var(--color-info)' : 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  >
                    <span
                      className="w-10 h-10 rounded-[var(--radius-sm)] border flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--color-surface)',
                        borderColor: selected ? 'var(--color-info)' : 'var(--color-border-subtle)',
                      }}
                    >
                      <ThemeAccentIcon
                        slot="emblem"
                        atmosphere={id}
                        size={36}
                        fallback={fallbackEmblemIcon(id)}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold leading-snug truncate">
                        {preset.name}
                      </span>
                      <span
                        className="block text-xs leading-snug truncate"
                        style={{ color: 'var(--color-text-dim)' }}
                      >
                        {preset.tagline}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Khối 2: Điều khiển phát nhạc */}
          <section
            className="space-y-3 pt-4 border-t"
            style={{ borderColor: 'var(--color-border-subtle)' }}
            data-testid="atmosphere-block-transport"
          >
            {activePreset.hasBgmPlaylist ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-xs font-semibold truncate"
                    style={{ color: 'var(--color-text-dim)' }}
                  >
                    {currentTrackTitle ?? activePreset.name}
                  </span>
                </div>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={prevTrack}
                    aria-label="Bài trước"
                    data-testid="atmosphere-prev"
                    className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={isAudioPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                    data-testid="atmosphere-play-toggle"
                    className="min-w-[56px] min-h-[44px] px-4 inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-info)',
                      borderColor: 'var(--color-info)',
                      color: 'var(--color-on-accent)',
                    }}
                  >
                    {isAudioPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                  </button>
                  <button
                    type="button"
                    onClick={nextTrack}
                    aria-label="Bài tiếp theo"
                    data-testid="atmosphere-next"
                    className="w-11 h-11 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-md)] border cursor-pointer"
                    style={{
                      backgroundColor: 'var(--color-surface-2)',
                      borderColor: 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                {activePreset.tagline}
              </p>
            )}
          </section>

          {/* Khối 3: Lớp Nhạc / Tiếng nền / Tiếng ồn tập trung dùng chung + Tuỳ chọn nghe */}
          <section
            className="space-y-3 pt-4 border-t"
            style={{ borderColor: 'var(--color-border-subtle)' }}
            data-testid="atmosphere-block-layers"
          >
            {activePreset.hasBgmPlaylist && (
              <div className="space-y-2">
                <SwitchRow
                  label="Nhạc"
                  description={!canSoftwareVolume ? 'Dùng nút âm lượng máy' : undefined}
                  checked={prefs.bgmEnabled}
                  onToggle={() => updatePrefs({ bgmEnabled: !prefs.bgmEnabled })}
                  testId="atmosphere-toggle-music"
                />
                {canSoftwareVolume && (
                  <div className="flex items-center gap-3 px-1">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={prefs.bgmVolume}
                      disabled={!prefs.bgmEnabled}
                      onChange={(e) => updatePrefs({ bgmVolume: Number(e.target.value) })}
                      aria-label="Âm lượng Nhạc"
                      data-testid="atmosphere-slider-music"
                      className="flex-1 min-h-[44px] cursor-pointer disabled:opacity-45"
                    />
                    <span
                      className="w-10 text-right text-xs font-bold tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                    >
                      {prefs.bgmVolume}%
                    </span>
                  </div>
                )}
              </div>
            )}

            {activePreset.hasAmbience && (
              <div className="space-y-2">
                <SwitchRow
                  label="Tiếng nền"
                  description={!canSoftwareVolume ? 'Dùng nút âm lượng máy' : undefined}
                  checked={prefs.ambienceEnabled}
                  onToggle={() => updatePrefs({ ambienceEnabled: !prefs.ambienceEnabled })}
                  testId="atmosphere-toggle-ambience"
                />
                {canSoftwareVolume && (
                  <div className="flex items-center gap-3 px-1">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={prefs.ambienceVolume}
                      disabled={!prefs.ambienceEnabled}
                      onChange={(e) => updatePrefs({ ambienceVolume: Number(e.target.value) })}
                      aria-label="Âm lượng Tiếng nền"
                      data-testid="atmosphere-slider-ambience"
                      className="flex-1 min-h-[44px] cursor-pointer disabled:opacity-45"
                    />
                    <span
                      className="w-10 text-right text-xs font-bold tabular-nums"
                      style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                    >
                      {prefs.ambienceVolume}%
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Tiếng ồn tập trung (0 KB, dùng chung ở mọi sân chơi) */}
            <div className="space-y-2">
              <SwitchRow
                label="Tiếng ồn tập trung"
                description="Âm nền êm tự tạo, dùng được ở mọi không gian"
                checked={prefs.focusNoise}
                onToggle={() => updatePrefs({ focusNoise: !prefs.focusNoise })}
                testId="atmosphere-toggle-focus-noise"
              />
              {prefs.focusNoise && (
                <div className="space-y-2.5 pl-1">
                  <div className="grid grid-cols-3 gap-2" role="group" aria-label="Màu tiếng ồn">
                    {NOISE_OPTIONS.map((opt) => {
                      const active = prefs.noiseColor === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => updatePrefs({ noiseColor: opt.id })}
                          className="min-h-[44px] px-2.5 py-2 rounded-[var(--radius-md)] border text-xs font-bold cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface-2))'
                              : 'var(--color-surface-2)',
                            borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                            color: 'var(--color-text)',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowAdvancedNoise((prev) => !prev)}
                      data-testid="atmosphere-noise-advanced-toggle"
                      className="min-h-[44px] px-2 text-xs font-semibold cursor-pointer underline"
                      style={{ color: 'var(--color-text-dim)' }}
                    >
                      {showAdvancedNoise ? 'Ẩn tuỳ chọn nâng cao' : 'Nâng cao'}
                    </button>
                    {showAdvancedNoise && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                          Nhịp rì rì · đang thử
                        </div>
                        <div className="grid grid-cols-3 gap-2" role="group" aria-label="Nhịp rì rì · đang thử">
                          {BEAT_OPTIONS.map((opt) => {
                            const active = prefs.beatMode === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                aria-pressed={active}
                                onClick={() => updatePrefs({ beatMode: opt.id })}
                                className="min-h-[44px] px-2.5 py-2 rounded-[var(--radius-md)] border text-xs font-bold cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: active
                                    ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface-2))'
                                    : 'var(--color-surface-2)',
                                  borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                                  color: 'var(--color-text)',
                                }}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
                <Headphones className="w-3.5 h-3.5 shrink-0" />
                <span>Tuỳ chọn nghe</span>
              </div>
              <SwitchRow
                label="Đang đeo tai nghe"
                checked={prefs.wearingHeadphones}
                onToggle={() => updatePrefs({ wearingHeadphones: !prefs.wearingHeadphones })}
                testId="atmosphere-toggle-headphones"
              />
              <SwitchRow
                label="Qua tab khác vẫn phát"
                checked={prefs.playInBackground}
                onToggle={() => updatePrefs({ playInBackground: !prefs.playInBackground })}
                testId="atmosphere-toggle-background"
              />
            </div>
          </section>

          {/* Khối 4: Hẹn tắt nhạc */}
          <section
            className="space-y-2 pt-4 border-t"
            style={{ borderColor: 'var(--color-border-subtle)' }}
            data-testid="atmosphere-block-sleep"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--color-text-dim)' }}>
              <Timer className="w-3.5 h-3.5 shrink-0" />
              <span>Hẹn tắt nhạc</span>
            </div>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Hẹn tắt nhạc">
              {SLEEP_OPTIONS.map((opt) => {
                const active = prefs.sleepTimerMin === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => updatePrefs({ sleepTimerMin: opt.value })}
                    data-testid={`atmosphere-sleep-${opt.value}`}
                    className="min-h-[44px] px-2 py-2 rounded-[var(--radius-md)] border text-xs font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--color-info) 16%, var(--color-surface-2))'
                        : 'var(--color-surface-2)',
                      borderColor: active ? 'var(--color-info)' : 'var(--color-border)',
                      color: 'var(--color-text)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Khối 5: Siêu mượt */}
          <section
            className="pt-4 border-t"
            style={{ borderColor: 'var(--color-border-subtle)' }}
            data-testid="atmosphere-block-smooth"
          >
            <SwitchRow
              label="Siêu mượt"
              description="Tắt hiệu ứng động cho nhẹ máy"
              checked={prefs.ultraSmooth}
              onToggle={() => updatePrefs({ ultraSmooth: !prefs.ultraSmooth })}
              testId="atmosphere-toggle-smooth"
            />
          </section>
        </div>
      </aside>
    </>
  );
};
