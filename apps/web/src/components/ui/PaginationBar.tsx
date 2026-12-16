'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SearchableSelect, type SelectOption } from './SearchableSelect';

export const PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const;
export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

/**
 * STRICT RULE: Options MUST contain pure numbers ONLY (5, 10, 20, 50) with NO accompanying text.
 */
const PURE_NUMERIC_PAGE_OPTIONS: SelectOption[] = PAGE_SIZE_OPTIONS.map((n) => ({
  value: String(n),
  label: String(n),
}));

interface PaginationBarProps {
  totalItems: number;
  page: number;
  pageSize: PageSizeOption;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: PageSizeOption) => void;
  className?: string;
}

export function PaginationBar({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  className = '',
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  // Build compact numbered page sequence
  const visiblePages: Array<number | 'ellipsis'> = [];
  if (totalPages <= 5) {
    for (let i = 1; i <= totalPages; i += 1) visiblePages.push(i);
  } else {
    visiblePages.push(1);
    if (safePage > 3) visiblePages.push('ellipsis');
    const from = Math.max(2, safePage - 1);
    const to = Math.min(totalPages - 1, safePage + 1);
    for (let i = from; i <= to; i += 1) visiblePages.push(i);
    if (safePage < totalPages - 2) visiblePages.push('ellipsis');
    visiblePages.push(totalPages);
  }

  return (
    <div
      data-testid="pagination-bar"
      className={`glass-row flex flex-wrap items-center justify-between gap-3 rounded-[22px] px-3.5 py-2.5 text-xs ${className}`}
    >
      {/* Left: Range counter & Pure-number Page Size Selector (5, 10, 20, 50) */}
      <div className="flex items-center gap-2.5">
        <span className="font-bold tabular-nums text-slate-600">
          {startIdx}–{endIdx} / {totalItems}
        </span>

        <div className="w-[74px]">
          <SearchableSelect
            value={String(pageSize)}
            onChange={(val) => {
              const parsed = Number(val) as PageSizeOption;
              if (PAGE_SIZE_OPTIONS.includes(parsed)) {
                onPageSizeChange(parsed);
                onPageChange(1);
              }
            }}
            options={PURE_NUMERIC_PAGE_OPTIONS}
            ariaLabel="Chọn số dòng hiển thị"
            searchPlaceholder="5, 10, 20, 50"
            compact
            openDirection="up"
            testId="page-size-select"
          />
        </div>
      </div>

      {/* Right: Page Buttons */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Trang trước"
          className="glass-circle-btn flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {visiblePages.map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-1.5 font-bold text-slate-400">
              …
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPageChange(entry)}
              aria-current={entry === safePage ? 'page' : undefined}
              className={`flex h-8 min-w-[32px] items-center justify-center rounded-full px-2 text-xs font-extrabold tabular-nums transition ${
                entry === safePage
                  ? 'btn-luminous-violet'
                  : 'text-slate-700 hover:bg-white/80 hover:text-luminous-violet'
              }`}
            >
              {entry}
            </button>
          ),
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Trang sau"
          className="glass-circle-btn flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
