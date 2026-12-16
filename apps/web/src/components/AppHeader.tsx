'use client';

import Link from 'next/link';
import {
  BookOpen,
  Download,
  Home,
  Mic,
  Shield,
  Sparkles,
  Store,
} from 'lucide-react';
import { useAppInstall } from './AppInstallHub';

interface AppHeaderProps {
  active?: 'home' | 'wards' | 'partner' | 'admin';
  subtitle?: string;
}

export function AppHeader({
  active = 'home',
  subtitle = 'Trợ lý Giọng nói • Trạm Neo 2 Tầng',
}: AppHeaderProps) {
  const { isStandalone, openInstallModal, triggerSmartInstall } = useAppInstall();

  return (
    <header className="pt-safe sticky top-0 z-40 px-3 pt-2.5 sm:px-4">
      <div className="glass-panel mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 rounded-[26px] px-3.5 py-2.5 sm:px-5">
        {/* Brand Identity (TidyTacts ✦ inspired crisp header) */}
        <Link href="/" className="group flex items-center gap-2.5">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl shadow-glow-violet transition group-hover:scale-105">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="Trạm Dân Sinh" className="h-10 w-10 object-cover" />
          </div>
          <div>
            <div className="flex items-center gap-1 text-sm font-black tracking-tight text-slate-950 sm:text-base">
              <span>Trạm Dân Sinh</span>
              <Sparkles className="h-3.5 w-3.5 text-luminous-violet" />
            </div>
            <p className="text-[11px] font-semibold text-slate-500">{subtitle}</p>
          </div>
        </Link>

        {/* Responsive Pill Navigation + App Install / Homepage Quick Trigger */}
        <nav className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
              active === 'home' ? 'btn-luminous-violet' : 'btn-luminous-pearl'
            }`}
          >
            <Mic className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Voice AI</span>
          </Link>

          <Link
            href="/dia-phuong"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
              active === 'wards' ? 'btn-luminous-aqua' : 'btn-luminous-pearl'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-teal-600" />
            <span className="hidden sm:inline">3.321 Phường</span>
          </Link>

          <Link
            href="/partner"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
              active === 'partner' ? 'btn-luminous-aqua' : 'btn-luminous-pearl'
            }`}
          >
            <Store className="h-3.5 w-3.5 text-amber-600" />
            <span>Đối tác</span>
          </Link>

          <Link
            href="/admin"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition ${
              active === 'admin' ? 'btn-luminous-violet' : 'btn-luminous-pearl'
            }`}
          >
            <Shield className="h-3.5 w-3.5 text-luminous-violet" />
            <span>Admin</span>
          </Link>

          {!isStandalone ? (
            <button
              type="button"
              onClick={() => void triggerSmartInstall()}
              data-testid="header-install-app-btn"
              className="btn-luminous-aqua inline-flex items-center gap-1.5 rounded-full px-3 py-1.5"
              title="Cài App Trạm Dân Sinh ra Màn hình chính hoặc lưu làm Trang chủ"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cài App</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openInstallModal('homepage')}
              className="glass-circle-btn inline-flex h-8 w-8 items-center justify-center rounded-full"
              title="Hướng dẫn lưu Trang chủ"
              aria-label="Hướng dẫn lưu Trang chủ"
            >
              <Home className="h-3.5 w-3.5" />
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
