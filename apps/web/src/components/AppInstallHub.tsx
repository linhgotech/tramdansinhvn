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

const DISMISS_KEY = 'tramds_install_banner_dismissed_until';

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
        title: 'Đã cài App Trạm Dân Sinh thành công!',
        description: 'App sẽ tự động cập nhật đồng bộ mỗi khi có tính năng mới.',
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
          pushToast({
            tone: 'success',
            title: 'Đang thêm Trạm Dân Sinh ra Màn hình chính',
            description: 'Mở ứng dụng 1 chạm, không cần gõ địa chỉ web nữa.',
          });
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
  }, [deferredPrompt, openInstallModal, pushToast]);

  const siteUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : process.env.NEXT_PUBLIC_SITE_URL || 'https://tramdansinh.mapz.vn';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(siteUrl);
      setCopiedUrl(true);
      pushToast({
        tone: 'success',
        title: 'Đã sao chép địa chỉ Trạm Dân Sinh',
        description: siteUrl,
      });
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      pushToast({
        tone: 'info',
        title: 'Hãy sao chép đường dẫn',
        description: siteUrl,
      });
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

      {/* Synchronized Luminous Frost Popup for App Install & Set as Homepage */}
      <AppModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Cài App & Lưu Trang Chủ Tiện Dụng"
        subtitle="Chạy mượt trên Mobile, Tablet & PC — luôn tự động cập nhật như Webapp"
        icon={<Smartphone className="h-5 w-5 text-luminous-violet" />}
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          {installing && (
            <CountdownProgressBar
              active
              estimatedMs={2500}
              label="Đang kích hoạt trình cài đặt App..."
              sublabel="Xác nhận trong hộp thoại thiết bị để hoàn tất"
            />
          )}

          {/* Switchable Tabs inside Popup */}
          <div className="glass-row grid grid-cols-2 gap-1.5 rounded-full p-1">
            <button
              type="button"
              onClick={() => setGuideTab('install')}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-extrabold transition ${
                guideTab === 'install'
                  ? 'btn-luminous-violet'
                  : 'text-slate-700 hover:text-luminous-violet'
              }`}
            >
              <Download className="h-3.5 w-3.5" /> Cài App Mobile / Tablet
            </button>
            <button
              type="button"
              onClick={() => setGuideTab('homepage')}
              className={`flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-extrabold transition ${
                guideTab === 'homepage'
                  ? 'btn-luminous-aqua'
                  : 'text-slate-700 hover:text-teal-700'
              }`}
            >
              <Home className="h-3.5 w-3.5" /> Đặt làm Trang chủ
            </button>
          </div>

          {guideTab === 'install' ? (
            <div className="space-y-3">
              {/* Direct 1-Tap Install Button if Browser Supports It */}
              {deferredPrompt && (
                <button
                  type="button"
                  onClick={() => void triggerSmartInstall()}
                  className="btn-luminous-violet flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm font-extrabold"
                >
                  <Download className="h-4 w-4" /> Cài App Trạm Dân Sinh Ngay (1 chạm)
                </button>
              )}

              {/* Auto-Sync Promise Badge */}
              <div className="banner-iridescent flex items-center gap-3 rounded-[22px] p-3.5 text-xs">
                <div className="icon-orb-aqua flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                  <Sparkles className="h-5 w-5 text-teal-700" />
                </div>
                <div>
                  <p className="font-extrabold text-slate-950">
                    Cài 1 lần — Tự động nâng cấp đồng bộ mãi mãi
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                    Mỗi khi Trạm Dân Sinh cập nhật tính năng mới, App trên máy tự đồng bộ mượt mà
                    không cần vào kho ứng dụng hay cài lại.
                  </p>
                </div>
              </div>

              {/* Device Selector Pills */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['android', 'Android / Tablet', Smartphone],
                    ['ios', 'iPhone / iPad (Safari)', Tablet],
                    ['desktop', 'PC / Laptop', Laptop],
                  ] as const
                ).map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPlatform(key)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                      platform === key ? 'btn-luminous-violet' : 'btn-luminous-pearl'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>

              {platform === 'ios' && (
                <ol className="space-y-2 text-xs text-slate-800">
                  <li className="glass-row flex items-center gap-3 rounded-2xl p-3">
                    <span className="icon-orb-violet flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-black text-luminous-violet">
                      1
                    </span>
                    <span>
                      Mở <strong>{siteUrl}</strong> bằng trình duyệt <strong>Safari</strong> trên
                      iPhone hoặc iPad.
                    </span>
                  </li>
                  <li className="glass-row flex items-center gap-3 rounded-2xl p-3">
                    <span className="icon-orb-violet flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-black text-luminous-violet">
                      2
                    </span>
                    <span className="flex flex-wrap items-center gap-1">
                      Bấm nút <strong>Chia sẻ</strong>{' '}
                      <Share className="inline h-3.5 w-3.5 text-luminous-violet" /> ở thanh dưới cùng
                      (hoặc góc trên phải trên iPad).
                    </span>
                  </li>
                  <li className="glass-row flex items-center gap-3 rounded-2xl p-3">
                    <span className="icon-orb-aqua flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-black text-teal-700">
                      3
                    </span>
                    <span>
                      Cuộn xuống chọn <strong>&ldquo;Thêm vào MH chính&rdquo; (Add to Home Screen)</strong>{' '}
                      → bấm <strong>Thêm</strong>.
                    </span>
                  </li>
                </ol>
              )}

              {platform === 'android' && (
                <ol className="space-y-2 text-xs text-slate-800">
                  <li className="glass-row flex items-center gap-3 rounded-2xl p-3">
                    <span className="icon-orb-violet flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-black text-luminous-violet">
                      1
                    </span>
                    <span>
                      Trên <strong>Chrome / Edge / Samsung Internet</strong>, bấm biểu tượng{' '}
                      <strong>⋮</strong> (3 chấm góc trên bên phải).
                    </span>
                  </li>
                  <li className="glass-row flex items-center gap-3 rounded-2xl p-3">
                    <span className="icon-orb-aqua flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-black text-teal-700">
                      2
                    </span>
                    <span>
                      Chọn <strong>&ldquo;Cài đặt ứng dụng&rdquo;</strong> hoặc{' '}
                      <strong>&ldquo;Thêm vào màn hình chính&rdquo;</strong> → xác nhận{' '}
                      <strong>Cài đặt</strong>.
                    </span>
                  </li>
                </ol>
              )}

              {platform === 'desktop' && (
                <ol className="space-y-2 text-xs text-slate-800">
                  <li className="glass-row flex items-center gap-3 rounded-2xl p-3">
                    <span className="icon-orb-violet flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-black text-luminous-violet">
                      1
                    </span>
                    <span>
                      Trên <strong>Chrome / Edge / Cốc Cốc</strong> (PC &amp; Laptop), nhìn góc phải
                      thanh địa chỉ URL và bấm biểu tượng <strong>Cài đặt ứng dụng</strong>.
                    </span>
                  </li>
                  <li className="glass-row flex items-center gap-3 rounded-2xl p-3">
                    <span className="icon-orb-aqua flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-black text-teal-700">
                      2
                    </span>
                    <span>
                      Trạm Dân Sinh sẽ mở như một phần mềm độc lập trên Desktop/Taskbar và tự cập
                      nhật mọi lúc!
                    </span>
                  </li>
                </ol>
              )}
            </div>
          ) : (
            <div className="space-y-3 text-xs text-slate-800">
              {/* 1-Tap Copy URL Box */}
              <div className="glass-row flex items-center justify-between gap-2 rounded-2xl p-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-slate-500">Địa chỉ Trang chủ:</div>
                  <div className="truncate font-extrabold text-luminous-violet">{siteUrl}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="btn-luminous-aqua inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUrl ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>

              <div className="space-y-2">
                <div className="glass-row rounded-2xl p-3">
                  <p className="flex items-center gap-1.5 font-extrabold text-slate-950">
                    <Bookmark className="h-3.5 w-3.5 text-luminous-violet" />
                    Lưu nhanh trên Thanh Dấu trang (PC &amp; Laptop)
                  </p>
                  <p className="mt-1 text-slate-600">
                    Nhấn phím tắt <strong>Ctrl + D</strong> (Windows) hoặc <strong>⌘ + D</strong>{' '}
                    (MacBook) để ghim Trạm Dân Sinh lên thanh dấu trang trình duyệt.
                  </p>
                </div>

                <div className="glass-row rounded-2xl p-3">
                  <p className="font-extrabold text-slate-950">
                    Đặt làm Trang chủ Chrome / Cốc Cốc / Edge
                  </p>
                  <p className="mt-1 text-slate-600">
                    Mở <strong>Cài đặt (Settings)</strong> → <strong>Giao diện / Khi khởi động</strong>{' '}
                    → bật <strong>Trang chủ</strong> và dán đường dẫn <strong>{siteUrl}</strong>.
                  </p>
                </div>

                <div className="glass-row rounded-2xl p-3">
                  <p className="font-extrabold text-slate-950">
                    Đặt làm Mục ưa thích trên Safari (iPhone / iPad)
                  </p>
                  <p className="mt-1 text-slate-600">
                    Chạm biểu tượng <strong>Chia sẻ</strong> → chọn{' '}
                    <strong>&ldquo;Thêm vào Mục ưa thích&rdquo; (Add to Favorites)</strong> để luôn
                    hiện ngay đầu trang mới của Safari.
                  </p>
                </div>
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

/**
 * Iridescent Encouragement Banner (matches reference bottom "Our Goal" card)
 * Encourages Mobile/Tablet/PC users to install the App & bookmark as Browser Homepage.
 */
export function AppInstallBanner() {
  const { isStandalone, canDirectInstall, openInstallModal, triggerSmartInstall } = useAppInstall();
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const until = Number(window.localStorage.getItem(DISMISS_KEY) || '0');
      if (until > Date.now()) {
        queueMicrotask(() => setDismissed(true));
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  if (isStandalone || dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    } catch {
      // Ignore
    }
  };

  return (
    <section
      data-testid="app-install-banner"
      className="banner-iridescent relative flex flex-col gap-3 rounded-[26px] p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center gap-3.5 pr-7 sm:pr-0">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/75 shadow-sm ring-1 ring-white">
          <Smartphone className="h-6 w-6 text-luminous-violet" />
        </div>
        <div className="border-l border-white/70 pl-3.5">
          <h3 className="text-sm font-black tracking-tight text-slate-950">
            Cài App Trạm Dân Sinh ra Màn hình chính
          </h3>
          <p className="mt-0.5 text-xs font-medium text-slate-800">
            Mở 1 chạm khi cần cứu hộ gấp trên Mobile &amp; Tablet — tự động đồng bộ bản nâng cấp
            như Webapp!
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void triggerSmartInstall()}
          className="btn-luminous-violet inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
        >
          <Download className="h-3.5 w-3.5" />
          {canDirectInstall ? 'Cài App ngay' : 'Cài vào máy'}
        </button>
        <button
          type="button"
          onClick={() => openInstallModal('homepage')}
          className="btn-luminous-pearl inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-extrabold"
        >
          <Home className="h-3.5 w-3.5 text-teal-700" /> Lưu Trang chủ
        </button>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Ẩn gợi ý cài App"
        className="glass-circle-btn absolute right-3 top-3 flex h-7 w-7 items-center justify-center rounded-full sm:static sm:ml-1"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </section>
  );
}
