'use client';

import { useMemo, useState } from 'react';
import { CATEGORY_BY_ID, type StationPublicRecord } from '@tram-dan-sinh/shared';
import { Search } from 'lucide-react';
import { StationCard } from './StationCard';
import { normalizeVi } from '@/components/ui/normalize-vi';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { usePagination } from '@/components/ui/use-pagination';

const TIER_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Tất cả 2 tầng Trạm' },
  { value: 'verified_anchor', label: 'Chỉ Tầng 1 • Trạm Neo Xác Thực' },
  { value: 'community_listed', label: 'Chỉ Tầng 2 • Điểm Tham Khảo' },
];

interface PaginatedStationsSectionProps {
  stations: StationPublicRecord[];
}

export function PaginatedStationsSection({ stations }: PaginatedStationsSectionProps) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');

  const filtered = useMemo(() => {
    const q = normalizeVi(query);
    return stations.filter((s) => {
      if (tier !== 'all' && s.tier !== tier) return false;
      if (!q) return true;
      return normalizeVi(
        `${s.display_name} ${s.address_text} ${CATEGORY_BY_ID[s.category].label}`,
      ).includes(q);
    });
  }, [stations, query, tier]);

  const pagination = usePagination(filtered, 5);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-luminous-violet" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              pagination.setPage(1);
            }}
            placeholder="Tìm nhanh tên Trạm, địa chỉ hoặc dịch vụ..."
            className="glass-input w-full rounded-full py-2 pl-10 pr-4 text-xs font-semibold sm:text-sm"
          />
        </div>
        <div className="w-full sm:w-60">
          <SearchableSelect
            value={tier}
            onChange={(v) => {
              setTier(v);
              pagination.setPage(1);
            }}
            options={TIER_OPTIONS}
            size="sm"
            searchPlaceholder="Tìm nhanh phân tầng..."
            ariaLabel="Lọc theo tầng Trạm"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-[24px] p-6 text-center text-xs font-bold text-slate-600">
          Chưa có Trạm phù hợp với bộ lọc.
        </div>
      ) : (
        <>
          <div className="grid gap-3.5 md:grid-cols-2">
            {pagination.pageItems.map((st) => (
              <StationCard key={st.id} station={st} />
            ))}
          </div>

          <PaginationBar
            totalItems={pagination.totalItems}
            page={pagination.page}
            pageSize={pagination.pageSize}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
          />
        </>
      )}
    </div>
  );
}
