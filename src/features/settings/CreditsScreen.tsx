import React from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowLeft, ExternalLink, Play, ShieldCheck } from 'lucide-react';
import { Button, LiveCard, Mascot, Pill } from '../../design/components';
import runtimeLicenses from '../../core/diagnostics/runtimeLicenses.json';
import { getBuildInfo } from '../../core/diagnostics/log';

interface LicenseEntry {
  name: string;
  version: string;
  license: string;
  homepage: string;
}

const RUNTIME_PACKAGES = (runtimeLicenses.packages ?? []) as LicenseEntry[];

export const CreditsScreen: React.FC = () => {
  const [, navigate] = useLocation();
  const baseUrl = import.meta.env.BASE_URL;
  const buildInfo = getBuildInfo();

  return (
    <div className="space-y-5 pb-8" data-testid="credits-screen">
      {/* Hero trang Ghi công & Quyền riêng tư (M1 ≥ 15% + M3 Lexi + D6 đúng 1 nút primary) */}
      <div
        className="relative overflow-hidden rounded-[var(--radius-lg)] border p-4 sm:p-5 min-h-[160px] md:min-h-[205px] flex flex-col justify-between gap-3"
        style={{
          backgroundColor: 'var(--color-surface)',
          borderColor: 'var(--color-border)',
          backgroundImage: `linear-gradient(135deg, color-mix(in srgb, var(--color-info) 12%, transparent), color-mix(in srgb, var(--color-reading) 10%, transparent)), url(${baseUrl}assets/illustrations/goals.svg)`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right -12px bottom -12px',
          backgroundSize: 'cover',
        }}
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, var(--color-surface) 0%, color-mix(in srgb, var(--color-surface) 92%, transparent) 72%, color-mix(in srgb, var(--color-surface) 78%, transparent) 100%)',
          }}
          aria-hidden="true"
        />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/shield.webp`}
                alt=""
                width={32}
                height={32}
                loading="eager"
                decoding="async"
                className="w-8 h-8 object-contain shrink-0"
              />
              <Pill tone="info">Minh bạch nguồn mở & Quyền riêng tư</Pill>
              <Pill tone="neutral">v{buildInfo.version}</Pill>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--color-text)' }}>
              Ghi công nguồn tài nguyên & Quyền riêng tư
            </h1>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              Danh mục đầy đủ 5 nhóm tài nguyên (Asset, Âm thanh, Dữ liệu, Phông chữ, Thư viện mã
              nguồn mở) và cam kết dữ liệu lưu 100% trên thiết bị.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="primary"
                skill="info"
                rightIcon={<Play className="w-4 h-4" />}
                onClick={() => navigate('/')}
                data-testid="credits-back-home-btn"
              >
                Quay lại học ngay
              </Button>
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-[var(--radius-md)] border text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text)',
                }}
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Về Cài đặt</span>
              </Link>
            </div>
          </div>

          <Mascot
            state="chao"
            size={76}
            say="Dữ liệu luôn ở trên máy bạn!"
            className="shrink-0"
          />
        </div>
      </div>

      {/* Khối Quyền riêng tư (PB-12) */}
      <LiveCard skill="reading" tilt={false}>
        <div className="space-y-3" data-testid="credits-privacy-card">
          <div className="flex items-center gap-3">
            <img
              src={`${baseUrl}assets/icons/fluent/ui/check.webp`}
              alt=""
              width={36}
              height={36}
              loading="eager"
              decoding="async"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div>
              <h2 className="text-lg font-bold" style={{ color: 'var(--color-text)' }}>
                Cam kết quyền riêng tư
              </h2>
              <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                Không máy chủ lưu trữ · Không quảng cáo · Không theo dõi hành vi
              </p>
            </div>
          </div>
          <ul className="space-y-1.5 text-sm leading-relaxed list-disc list-inside" style={{ color: 'var(--color-text)' }}>
            <li>
              <strong>100% lưu cục bộ:</strong> Toàn bộ thẻ ôn, bài viết, lịch sử học, nhật ký lỗi và
              mẫu đo hiệu năng lưu trực tiếp trong IndexedDB trên thiết bị của bạn.
            </li>
            <li>
              <strong>Không gọi API trả phí:</strong> Tính năng chấm Writing/Speaking hoạt động bằng
              cách tạo gói chấm để bạn tự dán vào cuộc trò chuyện Claude và dán kết quả lại.
            </li>
            <li>
              <strong>Toàn quyền kiểm soát:</strong> Bạn có thể xuất sao lưu JSON, khôi phục Gộp hoặc
              xoá dữ liệu 2 bước (có tuỳ chọn giữ lại bản ghi âm) bất cứ lúc nào tại mục Cài đặt.
            </li>
          </ul>
          <div className="pt-1">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-xs font-semibold"
              style={{
                backgroundColor: 'var(--color-surface-2)',
                borderColor: 'var(--color-border)',
                color: 'var(--color-text)',
              }}
            >
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--color-reading)' }} aria-hidden="true" />
              <span>Mở Cài đặt để sao lưu hoặc xoá dữ liệu</span>
            </Link>
          </div>
        </div>
      </LiveCard>

      {/* 4 nhóm tài nguyên đầu: Asset, Âm thanh, Dữ liệu, Phông chữ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <LiveCard skill="vocab" tilt={false} breathing={false}>
          <div className="space-y-2.5" data-testid="credits-group-assets">
            <div className="flex items-center gap-3">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/rocket.webp`}
                alt=""
                width={36}
                height={36}
                loading="eager"
                decoding="async"
                className="w-9 h-9 object-contain shrink-0"
              />
              <div>
                <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                  1. Asset đồ hoạ & Nhân vật
                </h2>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  153 tệp được kiểm băm SHA-256 trong public/assets/CREDITS.md
                </p>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Microsoft Fluent Emoji 3D (MIT):</strong>{' '}
                Nhân vật Lexi (8 trạng thái WebP) và bộ biểu tượng màu cho 12 chế độ, huy hiệu, UI.
              </li>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>unDraw (unDraw License):</strong> 6 hình
                minh hoạ SVG nền Hero (đổi màu chủ đạo sang token ứng dụng).
              </li>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Kenney Particle & UI Packs (CC0):</strong>{' '}
                Kết cấu hạt hiệu ứng và giao diện Kho lưu trữ V1/V2.
              </li>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Game-icons.net (CC BY 3.0) & 0x72 (CC0):</strong>{' '}
                Biểu tượng đơn sắc trò chơi (Lorc, Delapouite, Carl Olsen) và sprite kho V1/V2.
              </li>
            </ul>
          </div>
        </LiveCard>

        <LiveCard skill="listening" tilt={false} breathing={false}>
          <div className="space-y-2.5" data-testid="credits-group-audio">
            <div className="flex items-center gap-3">
              <img
                src={`${baseUrl}assets/icons/fluent/games/l1.webp`}
                alt=""
                width={36}
                height={36}
                loading="eager"
                decoding="async"
                className="w-9 h-9 object-contain shrink-0"
              />
              <div>
                <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                  2. Âm thanh & Giọng đọc
                </h2>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  100% âm thanh render ngoại tuyến, không dùng giọng máy trình duyệt
                </p>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Hiệu ứng SFX (Kenney Interface & Digital Audio · CC0):</strong>{' '}
                12 cue chuẩn hoá −20 LUFS ghép sprite WebM/MP3 phát qua Howler.
              </li>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Giọng đọc học thuật (Edge-TTS Neural Voices):</strong>{' '}
                2.207 phát âm từ vựng (UK), 32 bài nghe Listening đa giọng (UK, US, AU, NZ, CA) và 700
                câu chính tả L2 chuẩn hoá tốc độ WPM & âm lượng −16 LUFS cho sử dụng cá nhân phi thương mại.
              </li>
            </ul>
          </div>
        </LiveCard>

        <LiveCard skill="reading" tilt={false} breathing={false}>
          <div className="space-y-2.5" data-testid="credits-group-data">
            <div className="flex items-center gap-3">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/bookmark.webp`}
                alt=""
                width={36}
                height={36}
                loading="eager"
                decoding="async"
                className="w-9 h-9 object-contain shrink-0"
              />
              <div>
                <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                  3. Dữ liệu & Nội dung học
                </h2>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Đề luyện tập gốc, không phải đề thi thật, kiểm chứng độc lập
                </p>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Nhãn cấp độ CEFR:</strong> Tham chiếu
                CEFR-J Wordlist (Tono Lab, TUFS) và Octanove Labs (CC BY-SA 4.0).
              </li>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Từ vựng tần suất học thuật:</strong> Tham
                khảo khung NGSL / NAWL & AWL; toàn bộ câu ví dụ, bài đọc, kịch bản nghe và đề viết được
                biên soạn mới và qua vòng giải mù độc lập.
              </li>
            </ul>
          </div>
        </LiveCard>

        <LiveCard skill="writing" tilt={false} breathing={false}>
          <div className="space-y-2.5" data-testid="credits-group-fonts">
            <div className="flex items-center gap-3">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/lightbulb.webp`}
                alt=""
                width={36}
                height={36}
                loading="eager"
                decoding="async"
                className="w-9 h-9 object-contain shrink-0"
              />
              <div>
                <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                  4. Phông chữ hiển thị (OFL-1.1)
                </h2>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Đóng gói cục bộ định dạng WOFF2 subset tiếng Việt & Latin
                </p>
              </div>
            </div>
            <ul className="space-y-1.5 text-xs leading-relaxed" style={{ color: 'var(--color-text-dim)' }}>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Be Vietnam Pro:</strong> Giao diện chính
                tiếng Việt (SIL OFL 1.1).
              </li>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Source Serif 4:</strong> Bài đọc dài và ký
                hiệu phiên âm IPA (SIL OFL 1.1).
              </li>
              <li>
                <strong style={{ color: 'var(--color-text)' }}>Baloo 2 & JetBrains Mono:</strong> Tiêu đề
                nhịp game và chữ số bộ đếm, thời gian (SIL OFL 1.1).
              </li>
            </ul>
          </div>
        </LiveCard>
      </div>

      {/* Nhóm 5: Thư viện mã nguồn mở runtime (sinh tự động bởi scripts/qa/licenses.mjs) */}
      <LiveCard skill="info" tilt={false} breathing={false}>
        <div className="space-y-3" data-testid="credits-group-libraries">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <img
                src={`${baseUrl}assets/icons/fluent/ui/brain.webp`}
                alt=""
                width={36}
                height={36}
                loading="eager"
                decoding="async"
                className="w-9 h-9 object-contain shrink-0"
              />
              <div>
                <h2 className="text-base font-bold" style={{ color: 'var(--color-text)' }}>
                  5. Thư viện mã nguồn mở ({RUNTIME_PACKAGES.length} gói runtime)
                </h2>
                <p className="text-xs" style={{ color: 'var(--color-text-dim)' }}>
                  Sinh tự động từ package.json & node_modules bởi scripts/qa/licenses.mjs
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {RUNTIME_PACKAGES.map((pkg) => (
              <div
                key={pkg.name}
                className="p-3 rounded-[var(--radius-md)] border flex items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: 'var(--color-surface-2)',
                  borderColor: 'var(--color-border)',
                }}
              >
                <div className="min-w-0">
                  <div className="font-bold truncate" style={{ color: 'var(--color-text)' }}>
                    {pkg.name}
                  </div>
                  <div
                    className="tabular-nums truncate"
                    style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-text-dim)' }}
                  >
                    v{pkg.version}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Pill tone="neutral">{pkg.license}</Pill>
                  {pkg.homepage && pkg.homepage.startsWith('http') && (
                    <a
                      href={pkg.homepage}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Trang chủ ${pkg.name}`}
                      className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] -mr-2 rounded-[var(--radius-sm)]"
                      style={{ color: 'var(--color-text-dim)' }}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </LiveCard>
    </div>
  );
};
