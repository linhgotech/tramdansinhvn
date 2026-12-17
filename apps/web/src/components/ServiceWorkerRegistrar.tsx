'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';

const CURRENT_BUILD_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? 'v3.0';
const RELOAD_GUARD_KEY = 'tramds_v3_synced_build';

export function ServiceWorkerRegistrar() {
  const [updatingVersion, setUpdatingVersion] = useState<string | null>(null);
  const triggeringRef = useRef(false);

  const triggerSeamlessSync = useCallback((nextVersion: string) => {
    if (triggeringRef.current || typeof window === 'undefined') return;
    try {
      if (window.sessionStorage.getItem(RELOAD_GUARD_KEY) === nextVersion) return;
      window.sessionStorage.setItem(RELOAD_GUARD_KEY, nextVersion);
    } catch {
      // Ignore
    }

    triggeringRef.current = true;
    setUpdatingVersion(nextVersion);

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
    }, 2000);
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
      // Offline
    }
  }, [triggerSeamlessSync]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    let swRegistration: ServiceWorkerRegistration | null = null;
    let hasInitialController = Boolean(navigator.serviceWorker?.controller);

    const handleControllerChange = () => {
      if (hasInitialController) triggerSeamlessSync(`sw-${Date.now()}`);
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

    const handleWake = () => {
      if (document.visibilityState === 'visible') {
        void swRegistration?.update().catch(() => undefined);
        void checkLiveBuildVersion();
      }
    };

    const initialTimer = window.setTimeout(() => void checkLiveBuildVersion(), 4000);
    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void checkLiveBuildVersion();
    }, 5 * 60 * 1000);

    document.addEventListener('visibilitychange', handleWake);
    window.addEventListener('online', handleWake);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(pollInterval);
      document.removeEventListener('visibilitychange', handleWake);
      window.removeEventListener('online', handleWake);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      }
    };
  }, [checkLiveBuildVersion, triggerSeamlessSync]);

  if (!updatingVersion) return null;

  return (
    <div className="fixed inset-x-3 top-3 z-[100] mx-auto max-w-md">
      <div className="bento-shell rounded-[22px] p-3">
        <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-900">
          <RefreshCw className="h-4 w-4 animate-spin text-fintech-cobalt" />
          Có bản nâng cấp Trạm Dân Sinh mới!
        </div>
        <CountdownProgressBar
          active
          variant="compact"
          estimatedMs={2000}
          label="Tự động đồng bộ phiên bản mới..."
        />
      </div>
    </div>
  );
}
