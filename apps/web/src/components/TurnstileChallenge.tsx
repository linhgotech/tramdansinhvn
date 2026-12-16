'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
          callback: (token: string) => void;
          'error-callback'?: () => void;
          'expired-callback'?: () => void;
        },
      ) => string;
      remove?: (widgetId: string) => void;
    };
  }
}

interface TurnstileChallengeProps {
  onToken: (token: string) => void;
  onError?: (message: string) => void;
}

const TURNSTILE_SCRIPT_ID = 'tramds-cloudflare-turnstile-script';

function ensureTurnstileScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('No window'));
    if (window.turnstile) return resolve();

    const existing = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Không tải được Cloudflare Turnstile')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.id = TURNSTILE_SCRIPT_ID;
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Không tải được lớp bảo vệ Cloudflare Turnstile'));
    document.head.appendChild(script);
  });
}

export function TurnstileChallenge({ onToken, onError }: TurnstileChallengeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(true);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';

  useEffect(() => {
    if (!siteKey) {
      onToken(`dev-turnstile-${Date.now()}`);
      return;
    }

    let cancelled = false;
    let widgetId: string | null = null;

    ensureTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return;
        setLoading(false);
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'light',
          size: 'flexible',
          callback: (token) => {
            if (!cancelled) onToken(token);
          },
          'error-callback': () => {
            if (!cancelled) {
              onError?.('Xác thực chống bot Cloudflare gặp lỗi. Vui lòng thử lại.');
            }
          },
          'expired-callback': () => {
            if (!cancelled) {
              onError?.('Phiên xác thực đã hết hạn. Vui lòng bấm lại để mở số.');
            }
          },
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setLoading(false);
          onError?.(err instanceof Error ? err.message : 'Lỗi tải Cloudflare Turnstile.');
        }
      });

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // Ignore cleanup error
        }
      }
    };
  }, [siteKey, onToken, onError]);

  if (!siteKey) return null;

  return (
    <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-radar-safe" />
        ) : (
          <ShieldCheck className="h-3.5 w-3.5 text-radar-safe" />
        )}
        Đang xác thực bảo vệ chống cào số điện thoại (Cloudflare Turnstile)...
      </div>
      <div ref={containerRef} />
    </div>
  );
}
