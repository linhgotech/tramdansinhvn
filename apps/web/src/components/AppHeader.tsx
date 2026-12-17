'use client';

import Link from 'next/link';
import { Download, Home, Radio, ShieldCheck, Store } from 'lucide-react';
import { useAppInstall } from './AppInstallHub';

interface AppHeaderProps {
  active?: 'citizen' | 'partner' | 'admin' | 'seo';
  subtitle?: string;
}

export function AppHeader({
  active = 'citizen',
  subtitle = 'Phát Sóng Nhu Cầu Ngược • 30 Giây Có Thợ Báo Giá',
}: AppHeaderProps) {
  const { isStandalone, openInstallModal, triggerSmartInstall } = useAppInstall();

  return (
    <header className="pt-safe sticky top-0 z-40 px-3 pt-2.5 sm:px-4">
      <div className="bento-shell mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 rounded-[24px] px-3.5 py-2.5 sm:px-5">
        <Link href="/" className="group flex items-center gap-2.5">
          <div className="btn-cobalt flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition group-hover:scale-105">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-sm font-black tracking-tight text-slate-950 sm:text-base">
              <span>Trạm Dân Sinh</span>
              <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-extrabold text-fintech-cobalt-deep">
                V3.0
              </span>
            </div>
            <p className="text-[11px] font-medium text-slate-500">{subtitle}</p>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
              active === 'citizen' ? 'btn-cobalt' : 'btn-ceramic'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>Phát Sóng</span>
          </Link>

          <Link
            href="/partner"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
              active === 'partner' ? 'btn-emerald' : 'btn-ceramic'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            <span>Đối tác / Thợ</span>
          </Link>

          <Link
            href="/admin"
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition ${
              active === 'admin' ? 'btn-obsidian' : 'btn-ceramic'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Quản trị</span>
          </Link>

          {!isStandalone ? (
            <button
              type="button"
              onClick={() => void triggerSmartInstall()}
              data-testid="header-install-app-btn"
              className="btn-ceramic inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-fintech-cobalt-deep"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cài App</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openInstallModal('homepage')}
              aria-label="Lưu làm Trang chủ"
              className="bento-circle-btn flex h-8 w-8 items-center justify-center rounded-full"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
