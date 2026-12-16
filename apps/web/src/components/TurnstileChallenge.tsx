'use client';

import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { CountdownProgressBar } from '@/components/ui/CountdownProgressBar';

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
  compactLabel?: string;
}

const SCRIPT_ID = 'tramds-v2-turnstile-script';

function loadTurnstileScript(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('No window'));
    if (window.turnstile) return resolve();
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Không tải được Turnstile')), {
        once: true,
      });
      return;
    }
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Không tải được Cloudflare Turnstile'));
    document.head.appendChild(script);
  });
}

export function TurnstileChallenge({
  onToken,
  onError,
  compactLabel = 'Đang xác thực bảo vệ chống bot Cloudflare Turnstile...',
}: TurnstileChallengeProps) {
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

    loadTurnstileScript()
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
            if (!cancelled) onError?.('Xác thực Cloudflare gặp lỗi, vui lòng thử lại.');
          },
          'expired-callback': () => {
            if (!cancelled) onError?.('Phiên xác thực hết hạn, vui lòng thử lại.');
          },
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setLoading(false);
          onError?.(err instanceof Error ? err.message : 'Lỗi xác thực bảo mật.');
        }
      });

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // Ignore
        }
      }
    };
  }, [siteKey, onToken, onError]);

  if (!siteKey) return null;

  return (
    <div className="glass-card mt-3 rounded-2xl p-3">
      {loading ? (
        <CountdownProgressBar
          active
          variant="compact"
          estimatedMs={1800}
          label={compactLabel}
        />
      ) : (
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold text-teal-800">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
          {compactLabel}
        </div>
      )}
      <div ref={containerRef} />
    </div>
  );
}
