'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, MapPin, Search } from 'lucide-react';
import type { WardWithProvince } from '@/lib/fallback-data';

interface WardSearchBoxProps {
  wards: WardWithProvince[];
}

export function WardSearchBox({ wards }: WardSearchBoxProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return wards;
    return wards.filter((w) =>
      [w.name, w.province_name, w.legacy_district ?? '', ...w.legacy_names, w.merger_note ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [query, wards]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập tên phường/xã cũ hoặc mới (VD: Phường An Cư, Xuân Khánh, Lê Bình, Bình Thủy...)"
          className="w-full rounded-2xl border border-slate-300 bg-white py-3.5 pl-12 pr-4 text-sm font-medium text-slate-900 shadow-sm focus:border-radar-safe focus:outline-none"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-sm text-slate-600">
          Không tìm thấy phường/xã khớp &ldquo;{query}&rdquo; trong danh mục TP. Cần Thơ mẫu.
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {filtered.map((ward) => (
            <Link
              key={ward.id}
              href={`/dia-phuong/${ward.province_slug}/${ward.slug}`}
              className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-radar-safe hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-radar-safe">
                    <MapPin className="h-3.5 w-3.5" /> {ward.province_name}
                  </span>
                  <h3 className="mt-1 text-base font-extrabold text-slate-900 group-hover:text-radar-safe">
                    {ward.name}
                  </h3>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-1 group-hover:text-radar-safe" />
              </div>
              {ward.legacy_names.length > 0 && (
                <p className="mt-2 text-xs text-slate-600">
                  <strong className="text-slate-800">Địa bàn cũ:</strong>{' '}
                  {ward.legacy_names.join(', ')}
                </p>
              )}
              {ward.merger_note && (
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{ward.merger_note}</p>
              )}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
