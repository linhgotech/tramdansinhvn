'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { VIETNAM_34_PROVINCES } from '@tram-dan-sinh/shared';
import { MapPin, Search } from 'lucide-react';
import { normalizeVi } from '@/components/ui/normalize-vi';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { SearchableSelect, type SelectOption } from '@/components/ui/SearchableSelect';
import { usePagination } from '@/components/ui/use-pagination';

const REGION_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Tất cả 34 Tỉnh/Thành', sublabel: 'Mạng lưới toàn quốc' },
  { value: 'Mekong Delta', label: 'Đồng bằng Sông Cửu Long', sublabel: 'Tâm điểm TP. Cần Thơ' },
  { value: 'Southeast', label: 'Đông Nam Bộ', sublabel: 'TP.HCM, Đồng Nai, Tây Ninh' },
  { value: 'Central Highlands', label: 'Tây Nguyên', sublabel: 'Lâm Đồng, Đắk Lắk, Gia Lai' },
  { value: 'Central', label: 'Miền Trung', sublabel: 'Đà Nẵng, Huế, Khánh Hòa...' },
  { value: 'North', label: 'Miền Bắc', sublabel: 'Hà Nội, Hải Phòng...' },
];

export function PaginatedProvincesGrid() {
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('all');

  const filtered = useMemo(() => {
    const q = normalizeVi(query);
    return VIETNAM_34_PROVINCES.filter((prov) => {
      if (region !== 'all' && prov.region !== region) return false;
      if (!q) return true;
      return normalizeVi(`${prov.name} ${prov.slug} ${prov.code}`).includes(q);
    });
  }, [query, region]);

  const pagination = usePagination(filtered, 10);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-luminous-violet" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              pagination.setPage(1);
            }}
            placeholder="Tìm nhanh tỉnh/thành (VD: Can Tho, Ha Noi, Ho Chi Minh, Da Nang...)"
            className="glass-input w-full rounded-full py-2.5 pl-11 pr-4 text-xs font-semibold sm:text-sm"
          />
        </div>
        <div className="w-full sm:w-64">
          <SearchableSelect
            value={region}
            onChange={(val) => {
              setRegion(val);
              pagination.setPage(1);
            }}
            options={REGION_OPTIONS}
            searchPlaceholder="Tìm nhanh vùng miền..."
            ariaLabel="Lọc theo vùng miền"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {pagination.pageItems.map((prov) => (
          <Link
            key={prov.slug}
            id={prov.slug}
            href={
              prov.slug === 'can-tho'
                ? '/dia-phuong/can-tho/phuong-ninh-kieu'
                : `/dia-phuong/${prov.slug}/phuong-trung-tam`
            }
            className={`glass-card rounded-[22px] p-3.5 transition duration-200 hover:-translate-y-0.5 ${
              prov.isPhase1Launch
                ? 'ring-2 ring-teal-400/75'
                : 'hover:ring-2 hover:ring-luminous-violet/40'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <span className="truncate text-xs font-black text-slate-950">{prov.name}</span>
              {prov.isPhase1Launch && (
                <span className="btn-luminous-aqua rounded-full px-2 py-0.5 text-[10px] font-extrabold">
                  LIVE
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-slate-600">
              <MapPin className="h-3 w-3 text-luminous-violet" /> {prov.wardCount} xã/phường
            </div>
          </Link>
        ))}
      </div>

      <PaginationBar
        totalItems={pagination.totalItems}
        page={pagination.page}
        pageSize={pagination.pageSize}
        onPageChange={pagination.setPage}
        onPageSizeChange={pagination.setPageSize}
      />
    </div>
  );
}
