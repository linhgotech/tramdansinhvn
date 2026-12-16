'use client';

import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface AppModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  maxWidthClass?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Unified Crystal Glass Popup Modal
 * - Replaces all browser-native alert/confirm/prompt dialogs
 * - Mirrors reference UI's frosted rounded frame + circular top-right close button
 * - Responsive bottom-sheet on Mobile, centered floating glass modal on Tablet/PC
 */
export function AppModal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
}: AppModalProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/30 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`glass-panel pb-safe relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] ${maxWidthClass}`}
      >
        {/* Subtle iridescent top glow bar */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{
            background: 'linear-gradient(90deg, #F472B6 0%, #9333EA 50%, #2DD4BF 100%)',
          }}
        />

        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/75 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon && (
              <div className="icon-orb-violet flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-extrabold tracking-tight text-slate-950">{title}</h3>
              {subtitle && (
                <p className="mt-0.5 text-xs font-medium text-slate-600">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="glass-circle-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {/* Optional Footer */}
        {footer && (
          <div className="border-t border-white/75 bg-white/40 px-5 py-3.5">{footer}</div>
        )}
      </div>
    </div>
  );
}
