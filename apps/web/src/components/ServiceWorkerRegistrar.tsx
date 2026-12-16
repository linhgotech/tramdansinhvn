'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';

const CURRENT_BUILD_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? 'v2.1';
const RELOAD_GUARD_KEY = 'tramds_synced_build_version';

/**
 * Seamless Auto-Update Engine for Installed Mobile / Tablet PWAs & Web Browsers
 * - Registers /sw.js with updateViaCache: 'none'
 * - Checks /api/app-version (no-store) on mount, visibilitychange (re-opening app), online, and every 5 mins
 * - When a new Vercel build is deployed: shows a sleek Luminous Frost countdown bar, clears old caches,
 *   activates the new Service Worker, and silently reloads ONCE so the installed app stays 100% synced like a webapp!
 */
export function ServiceWorkerRegistrar() {
  const [updatingVersion, setUpdatingVersion] = useState<string | null>(null);
  const triggeringRef = useRef(false);

  const triggerSeamlessSync = useCallback((nextVersion: string) => {
    if (triggeringRef.current) return;
    if (typeof window === 'undefined') return;

    // Guard against reload loops on the same build version
    try {
      if (window.sessionStorage.getItem(RELOAD_GUARD_KEY) === nextVersion) {
        return;
      }
      window.sessionStorage.setItem(RELOAD_GUARD_KEY, nextVersion);
    } catch {
      // Ignore storage restrictions
    }

    triggeringRef.current = true;
    setUpdatingVersion(nextVersion);

    // Clear stale SW caches and request waiting worker to take control
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => {
          reg?.waiting?.postMessage({ type: 'SKIP_WAITING' });
          reg?.active?.postMessage({ type: 'CLEAR_CACHES' });
        })
        .catch(() => undefined);
    }

    window.setTimeout(() => {
      window.location.reload();
    }, 2200);
  }, []);

  const checkLiveBuildVersion = useCallback(async () => {
    if (typeof window === 'undefined' || !navigator.onLine) return;
    try {
      const res = await fetch(`/api/app-version?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'cache-control': 'no-cache' },
      });
      if (!res.ok) return;
      const data = (await res.json()) as { version?: string };
      const remoteVersion = data.version?.trim();
      if (remoteVersion && remoteVersion !== CURRENT_BUILD_VERSION) {
        triggerSeamlessSync(remoteVersion);
      }
    } catch {
      // Offline or transient network error — keep running smoothly
    }
  }, [triggerSeamlessSync]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let swRegistration: ServiceWorkerRegistration | null = null;
    let hasInitialController = Boolean(navigator.serviceWorker?.controller);

    const handleControllerChange = () => {
      if (hasInitialController) {
        triggerSeamlessSync(`sw-${Date.now()}`);
      }
      hasInitialController = true;
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
      navigator.serviceWorker
        .register('/sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          swRegistration = reg;
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                installing.postMessage({ type: 'SKIP_WAITING' });
              }
            });
          });
        })
        .catch(() => undefined);
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void swRegistration?.update().catch(() => undefined);
        void checkLiveBuildVersion();
      }
    };

    const handleOnline = () => {
      void swRegistration?.update().catch(() => undefined);
      void checkLiveBuildVersion();
    };

    // Initial check after hydration settles
    const initialTimer = window.setTimeout(() => {
      void checkLiveBuildVersion();
    }, 4000);

    // Periodic check every 5 minutes for long-lived installed apps
    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void swRegistration?.update().catch(() => undefined);
        void checkLiveBuildVersion();
      }
    }, 5 * 60 * 1000);

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
    };
  }, [checkLiveBuildVersion, triggerSeamlessSync]);

  if (!updatingVersion) return null;

  return (
    <div className="fixed inset-x-3 top-3 z-[100] mx-auto max-w-md">
      <div className="glass-panel rounded-[24px] p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-extrabold text-slate-900">
          <RefreshCw className="h-4 w-4 animate-spin text-luminous-violet" />
          Phát hiện phiên bản Trạm Dân Sinh mới!
        </div>
        <CountdownProgressBar
          active
          variant="compact"
          estimatedMs={2200}
          label="Tự động cập nhật đồng bộ App..."
        />
      </div>
    </div>
  );
}
