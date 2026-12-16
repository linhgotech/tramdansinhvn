'use client';

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  tone: ToastTone;
  title: string;
  description?: string;
}

interface ToastContextValue {
  pushToast: (input: { tone?: ToastTone; title: string; description?: string }) => void;
}

const ToastContext = createContext<ToastContextValue>({
  pushToast: () => undefined,
});

let nextToastSeq = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (input: { tone?: ToastTone; title: string; description?: string }) => {
      const id = nextToastSeq++;
      const tone = input.tone ?? 'info';
      setItems((prev) => [...prev.slice(-2), { id, tone, title: input.title, description: input.description }]);
      window.setTimeout(() => {
        setItems((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      {items.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed right-3 top-3 z-[95] flex w-[calc(100vw-24px)] max-w-sm flex-col gap-2 sm:right-5 sm:top-5"
        >
          {items.map((item) => (
            <div
              key={item.id}
              className="glass-panel pointer-events-auto flex items-start gap-2.5 rounded-[22px] p-3.5 text-xs"
            >
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  item.tone === 'success'
                    ? 'icon-orb-aqua text-teal-700'
                    : item.tone === 'error'
                      ? 'bg-rose-100 text-rose-600'
                      : 'icon-orb-violet text-luminous-violet'
                }`}
              >
                {item.tone === 'success' ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : item.tone === 'error' ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <Info className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-slate-950">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 font-medium text-slate-600">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Đóng thông báo"
                className="glass-circle-btn flex h-6 w-6 shrink-0 items-center justify-center rounded-full"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
