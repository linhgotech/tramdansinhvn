'use client';

import { useMemo, useState } from 'react';
import type { PageSizeOption } from './PaginationBar';

export function usePagination<T>(items: T[], initialPageSize: PageSizeOption = 5) {
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<PageSizeOption>(initialPageSize);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  return {
    page: safePage,
    pageSize,
    totalItems: items.length,
    totalPages,
    pageItems,
    setPage,
    setPageSize: (next: PageSizeOption) => {
      setPageSize(next);
      setPage(1);
    },
  };
}
