'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { normalizeVi } from './normalize-vi';

export interface SelectOption {
  value: string;
  label: string;
  sublabel?: string;
  searchText?: string;
}

interface SearchableSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  ariaLabel?: string;
  emptyText?: string;
  size?: 'sm' | 'md';
  /** Popover alignment & optional upward opening */
  align?: 'left' | 'right';
  openDirection?: 'down' | 'up';
  className?: string;
  triggerClassName?: string;
  /** Compact pure-numeric trigger styling (used for pagination 5/10/20/50) */
  compact?: boolean;
  disabled?: boolean;
  testId?: string;
}

/**
 * Custom Luminous Crystal Searchable Select
 * - Replaces 100% of native browser <select> elements across the system
 * - Instant Vietnamese diacritic-insensitive quick search on every option selector
 */
export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder = 'Chọn tùy chọn...',
  searchPlaceholder = 'Tìm nhanh...',
  ariaLabel,
  emptyText = 'Không tìm thấy tùy chọn phù hợp.',
  size = 'md',
  align = 'left',
  openDirection = 'down',
  className = '',
  triggerClassName = '',
  compact = false,
  disabled = false,
  testId,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filteredOptions = useMemo(() => {
    const q = normalizeVi(query);
    if (!q) return options;
    return options.filter((opt) =>
      normalizeVi(`${opt.label} ${opt.sublabel ?? ''} ${opt.searchText ?? ''} ${opt.value}`).includes(
        q,
      ),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };

    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleSelect = (nextValue: string) => {
    onChange(nextValue);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        data-testid={testId}
        aria-label={ariaLabel ?? placeholder}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (disabled) return;
          setOpen((v) => !v);
          if (open) setQuery('');
        }}
        className={`glass-input flex w-full items-center justify-between gap-2 text-left font-bold transition disabled:opacity-50 ${
          compact
            ? 'rounded-full px-3 py-1.5 text-xs'
            : size === 'sm'
              ? 'rounded-2xl px-3 py-2 text-xs'
              : 'rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm'
        } ${open ? 'border-luminous-violet ring-2 ring-violet-500/20' : ''} ${triggerClassName}`}
      >
        <span className={`truncate ${selectedOption ? 'text-slate-950' : 'text-slate-500'}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-luminous-violet transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`glass-panel absolute z-[70] overflow-hidden rounded-[22px] p-2 ${
            compact ? 'min-w-[118px]' : 'w-full min-w-[230px]'
          } ${align === 'right' ? 'right-0' : 'left-0'} ${
            openDirection === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          {/* Quick Search Input inside EVERY option popup */}
          <div className="relative mb-1.5">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-luminous-violet" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="w-full rounded-xl border border-white/90 bg-white/90 py-1.5 pl-8 pr-7 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:border-luminous-violet focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa từ khóa tìm nhanh"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-56 space-y-0.5 overflow-y-auto pr-0.5">
            {filteredOptions.length === 0 ? (
              <p className="px-2.5 py-3 text-center text-[11px] font-semibold text-slate-500">
                {emptyText}
              </p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(opt.value)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      isSelected
                        ? 'btn-luminous-violet font-extrabold'
                        : 'font-semibold text-slate-800 hover:bg-violet-50/90 hover:text-violet-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div
                          className={`truncate text-[10px] ${
                            isSelected ? 'text-white/85' : 'text-slate-500'
                          }`}
                        >
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
