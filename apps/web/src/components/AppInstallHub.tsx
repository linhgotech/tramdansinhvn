'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Home,
  Laptop,
  Share,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from 'lucide-react';
import { AppModal } from '@/components/ui/AppModal';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';
import { useToast } from '@/components/ui/ToastProvider';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

type GuideTab = 'install' | 'homepage';
type DevicePlatform = 'android' | 'ios' | 'desktop';

interface AppInstallContextValue {
  isStandalone: boolean;
  canDirectInstall: boolean;
  openInstallModal: (initialTab?: GuideTab) => void;
  triggerSmartInstall: () => Promise<void>;
}

const AppInstallContext = createContext<AppInstallContextValue>({
  isStandalone: false,
  canDirectInstall: false,
  openInstallModal: () => undefined,
  triggerSmartInstall: async () => undefined,
});

const DISMISS_KEY = 'tramds_v3_install_dismiss_until';

function detectPlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/android/.test(ua)) return 'android';
  return 'desktop';
}

export function AppInstallProvider({ children }: { children: ReactNode }) {
  const { pushToast } = useToast();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [platform, setPlatform] = useState<DevicePlatform>('desktop');
  const [modalOpen, setModalOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<GuideTab>('install');
  const [installing, setInstalling] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standaloneCheck =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);

    queueMicrotask(() => {
      setIsStandalone(standaloneCheck);
      setPlatform(detectPlatform());
    });

    const onBeforeInstall = (ev: Event) => {
      ev.preventDefault();
      setDeferredPrompt(ev as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
      setModalOpen(false);
      pushToast({
        tone: 'success',
        title: 'Đã cài App Trạm Dân Sinh V3.0!',
        description: 'App tự động đồng bộ bản nâng cấp mới như Webapp.',
      });
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, [pushToast]);

  const openInstallModal = useCallback((initialTab: GuideTab = 'install') => {
    setGuideTab(initialTab);
    setModalOpen(true);
  }, []);

  const triggerSmartInstall = useCallback(async () => {
    if (deferredPrompt) {
      setInstalling(true);
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          setDeferredPrompt(null);
        } else {
          openInstallModal('install');
        }
      } catch {
        openInstallModal('install');
      } finally {
        setInstalling(false);
      }
      return;
    }
    openInstallModal('install');
  }, [deferredPrompt, openInstallModal]);

  const siteUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SITE_URL || 'https://tramdansinh.mapz.vn';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(siteUrl);
      setCopiedUrl(true);
      pushToast({ tone: 'success', title: 'Đã sao chép địa chỉ', description: siteUrl });
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      pushToast({ tone: 'info', title: 'Địa chỉ Trang chủ', description: siteUrl });
    }
  };

  return (
    <AppInstallContext.Provider
      value={{
        isStandalone,
        canDirectInstall: Boolean(deferredPrompt),
        openInstallModal,
        triggerSmartInstall,
      }}
    >
      {children}

      <AppModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Cài App Trạm Dân Sinh & Lưu Trang Chủ"
        subtitle="Chạy mượt trên Mobile, Tablet & PC — tự động đồng bộ bản nâng cấp mới"
        icon={<Smartphone className="h-5 w-5 text-fintech-cobalt" />}
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          {installing && (
            <CountdownProgressBar
              active
              estimatedMs={2000}
              label="Đang mở trình cài đặt App..."
            />
          )}

          <div className="bento-subcard grid grid-cols-2 gap-1.5 rounded-full p-1">
            <button
              type="button"
              onClick={() => setGuideTab('install')}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
                guideTab === 'install' ? 'btn-cobalt' : 'text-slate-600'
              }`}
            >
              <Download className="h-3.5 w-3.5" /> Cài App ra MH chính
            </button>
            <button
              type="button"
              onClick={() => setGuideTab('homepage')}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-bold transition ${
                guideTab === 'homepage' ? 'btn-obsidian' : 'text-slate-600'
              }`}
            >
              <Home className="h-3.5 w-3.5" /> Đặt làm Trang chủ
            </button>
          </div>

          {guideTab === 'install' ? (
            <div className="space-y-3">
              {deferredPrompt && (
                <button
                  type="button"
                  onClick={() => void triggerSmartInstall()}
                  className="btn-cobalt flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-bold"
                >
                  <Download className="h-4 w-4" /> Cài App 1 chạm ngay
                </button>
              )}

              <div className="bento-virtual-card flex items-center gap-3 rounded-2xl p-3.5 text-xs">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/90 text-fintech-cobalt shadow-xs">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-extrabold text-slate-950">Cài 1 lần — Luôn tự động cập nhật</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    Mỗi khi hệ thống nâng cấp, App tự đồng bộ ngầm như Webapp mà không làm phiền bạn.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['android', 'Android / Tablet', Smartphone],
                    ['ios', 'iPhone / iPad', Tablet],
                    ['desktop', 'PC / Laptop', Laptop],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPlatform(key)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                      platform === key ? 'btn-cobalt' : 'btn-ceramic'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>

              {platform === 'ios' && (
                <ol className="space-y-2 text-xs text-slate-700">
                  <li className="bento-card rounded-2xl p-3">
                    <strong>1.</strong> Mở <strong>{siteUrl}</strong> bằng <strong>Safari</strong>.
                  </li>
                  <li className="bento-card flex items-center gap-1.5 rounded-2xl p-3">
                    <strong>2.</strong> Bấm nút <strong>Chia sẻ</strong>{' '}
                    <Share className="inline h-3.5 w-3.5 text-fintech-cobalt" /> ở thanh trình duyệt.
                  </li>
                  <li className="bento-card rounded-2xl p-3">
                    <strong>3.</strong> Chọn <strong>&ldquo;Thêm vào MH chính&rdquo;</strong> → <strong>Thêm</strong>.
                  </li>
                </ol>
              )}

              {platform === 'android' && (
                <ol className="space-y-2 text-xs text-slate-700">
                  <li className="bento-card rounded-2xl p-3">
                    <strong>1.</strong> Trên Chrome/Edge/Samsung, chạm biểu tượng <strong>⋮</strong> góc phải.
                  </li>
                  <li className="bento-card rounded-2xl p-3">
                    <strong>2.</strong> Chọn <strong>&ldquo;Cài đặt ứng dụng&rdquo;</strong> hoặc{' '}
                    <strong>&ldquo;Thêm vào màn hình chính&rdquo;</strong>.
                  </li>
                </ol>
              )}

              {platform === 'desktop' && (
                <div className="bento-card rounded-2xl p-3 text-xs text-slate-700">
                  Trên Chrome / Edge / Cốc Cốc, bấm biểu tượng <strong>Cài đặt App</strong> ở góc phải
                  thanh địa chỉ để mở Trạm Dân Sinh như phần mềm độc lập.
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 text-xs text-slate-700">
              <div className="bento-card flex items-center justify-between gap-2 rounded-2xl p-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-slate-500">Địa chỉ Trang chủ:</div>
                  <div className="truncate font-extrabold text-fintech-cobalt-deep">{siteUrl}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="btn-cobalt inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-2 text-xs font-bold"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUrl ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>
              <div className="bento-card rounded-2xl p-3">
                <p className="flex items-center gap-1.5 font-bold text-slate-950">
                  <Bookmark className="h-3.5 w-3.5 text-fintech-cobalt" /> Ghim nhanh Dấu trang
                </p>
                <p className="mt-1 text-slate-600">
                  Nhấn <strong>Ctrl + D</strong> (Windows) / <strong>⌘ + D</strong> (Mac) hoặc thêm vào{' '}
                  <strong>Mục ưa thích</strong> trên Safari/Chrome Mobile.
                </p>
              </div>
            </div>
          )}
        </div>
      </AppModal>
    </AppInstallContext.Provider>
  );
}

export function useAppInstall() {
  return useContext(AppInstallContext);
}

export function AppInstallBanner() {
  const { isStandalone, canDirectInstall, openInstallModal, triggerSmartInstall } = useAppInstall();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const until = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
      if (until > Date.now()) queueMicrotask(() => setDismissed(true));
    } catch {
      // Ignore
    }
  }, []);

  if (isStandalone || dismissed) return null;

  return (
    <section className="bento-virtual-card relative flex flex-col gap-3 rounded-[22px] p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3 pr-7 sm:pr-0">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/90 text-fintech-cobalt shadow-xs">
          <Smartphone className="h-5 w-5" />
        </div>
        <div>
          <h3 className="text-xs font-extrabold text-slate-950 sm:text-sm">
            Cài App Trạm Dân Sinh ra Màn hình chính
          </h3>
          <p className="mt-0.5 text-[11px] font-medium text-slate-600">
            Mở 1 chạm khi cần gọi thợ gấp trên Mobile &amp; Tablet — luôn tự động cập nhật đồng bộ.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void triggerSmartInstall()}
          className="btn-cobalt inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold"
        >
          <Download className="h-3.5 w-3.5" />
          {canDirectInstall ? 'Cài App ngay' : 'Cài vào máy'}
        </button>
        <button
          type="button"
          onClick={() => openInstallModal('homepage')}
          className="btn-ceramic inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold"
        >
          <Home className="h-3.5 w-3.5" /> Lưu Trang chủ
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          setDismissed(true);
          try {
            window.localStorage.setItem(DISMISS_KEY, String(Date.now() + 7 * 86_400_000));
          } catch {
            // Ignore
          }
        }}
        aria-label="Ẩn gợi ý cài App"
        className="bento-circle-btn absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full sm:static"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </section>
  );
}
