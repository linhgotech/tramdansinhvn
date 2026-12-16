'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import type { WardWithProvince } from '@/lib/fallback-data';
import { normalizeVi } from '@/components/ui/normalize-vi';
import { PaginationBar } from '@/components/ui/PaginationBar';
import { usePagination } from '@/components/ui/use-pagination';

export function WardSearchBox({ wards }: { wards: WardWithProvince[] }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = normalizeVi(query);
    if (!q) return wards;
    return wards.filter((w) =>
      normalizeVi(
        [w.name, w.province_name, w.legacy_district ?? '', ...w.legacy_names, w.merger_note ?? '']
          .join(' '),
      ).includes(q),
    );
  }, [query, wards]);

  const pagination = usePagination(filtered, 5);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-luminous-violet" />
        <input
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            pagination.setPage(1);
          }}
          placeholder="Tìm nhanh tên phường/xã cũ hoặc mới (VD: An Cu, Xuan Khanh, Le Binh, Binh Thuy...)"
          className="glass-input w-full rounded-full py-3 pl-11 pr-4 text-sm font-semibold"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card rounded-[24px] p-6 text-center text-xs font-bold text-slate-600">
          Không tìm thấy phường/xã phù hợp với từ khóa &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            {pagination.pageItems.map((ward) => (
              <Link
                key={ward.id}
                href={`/dia-phuong/${ward.province_slug}/${ward.slug}`}
                className="glass-card group rounded-[22px] p-4 transition duration-200 hover:-translate-y-0.5 hover:ring-2 hover:ring-luminous-violet/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <span className="icon-orb-aqua mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
                      <MapPin className="h-4 w-4 text-teal-700" />
                    </span>
                    <div>
                      <span className="text-[11px] font-extrabold text-teal-700">
                        {ward.province_name}
                      </span>
                      <h3 className="text-base font-black text-slate-950 group-hover:text-luminous-violet">
                        {ward.name}
                      </h3>
                    </div>
                  </div>
                  <span className="glass-circle-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition group-hover:translate-x-0.5">
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="mt-2.5 rounded-xl bg-white/70 px-3 py-1.5 text-xs text-slate-700">
                  <strong className="text-slate-900">Địa bàn cũ:</strong>{' '}
                  {ward.legacy_names.join(', ')}
                </p>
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
        </>
      )}
    </div>
  );
}
