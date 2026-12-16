import type { Metadata } from 'next';
import Link from 'next/link';
import {
  TOTAL_NATIONAL_WARDS,
  VIETNAM_34_PROVINCES,
} from '@tram-dan-sinh/shared';
import { ArrowLeft, Building2, MapPin, Radio } from 'lucide-react';
import { getAllIndexedWardsForProvince } from '@/lib/server-data';
import { WardSearchBox } from '@/components/WardSearchBox';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Sổ Tay 34 Tỉnh Thành & Tra Cứu Quy Đổi 3.321 Xã Phường Mới',
  description:
    'Tra cứu địa chỉ xã/phường cũ – mới sau sáp nhập cho 34 tỉnh/thành và 3.321 đơn vị hành chính Việt Nam. Xem đỉnh triều cường, lịch cắt điện/nước và thợ uy tín 3km tại TP. Cần Thơ.',
  alternates: { canonical: '/dia-phuong' },
};

export default async function ProvincesDirectoryPage() {
  const canThoWards = await getAllIndexedWardsForProvince('can-tho');

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="bg-surface-night text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-teal-300 hover:text-teal-200"
          >
            <ArrowLeft className="h-4 w-4" /> Quay về Bản đồ Radar
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-900/70 px-3 py-1 text-xs font-bold text-teal-200">
            <Radio className="h-3.5 w-3.5" /> 34 Tỉnh/Thành • {TOTAL_NATIONAL_WARDS.toLocaleString('vi-VN')} Xã/Phường
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 pt-8">
        <section className="space-y-3">
          <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Sổ Tay Phường Số &amp; Tra Cứu Quy Đổi Địa Chỉ Cũ – Mới
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
            Kiểm tra nhanh điểm ngập triều cường, lịch cắt điện/nước, thông tin sáp nhập phường/xã
            và danh bạ thợ uy tín bán kính 3km. Giai đoạn 1 kích hoạt dữ liệu trực tiếp tại{' '}
            <strong className="text-slate-900">TP. Cần Thơ</strong>.
          </p>
        </section>

        {/* Phase 1 Focus: TP. Cần Thơ Interactive Legacy Address Search */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              Tra cứu Phường/Xã trọng điểm TP. Cần Thơ (Giai đoạn 1)
            </h2>
          </div>
          <WardSearchBox wards={canThoWards} />
        </section>

        {/* All 34 Provinces Grid (National Programmatic SEO Architecture) */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-radar-safe" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Mạng lưới 34 Tỉnh/Thành &amp; {TOTAL_NATIONAL_WARDS.toLocaleString('vi-VN')} Xã/Phường Toàn Quốc
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {VIETNAM_34_PROVINCES.map((prov) => (
              <Link
                key={prov.slug}
                id={prov.slug}
                href={
                  prov.slug === 'can-tho'
                    ? '/dia-phuong/can-tho/phuong-ninh-kieu'
                    : `/dia-phuong/${prov.slug}/phuong-trung-tam`
                }
                className={`rounded-2xl border p-3.5 transition ${
                  prov.isPhase1Launch
                    ? 'border-radar-safe bg-teal-50/70 shadow-sm hover:bg-teal-50'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-slate-900">{prov.name}</span>
                  {prov.isPhase1Launch && (
                    <span className="rounded-full bg-radar-safe px-2 py-0.5 text-[10px] font-bold text-white">
                      LIVE
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-slate-600">
                  <MapPin className="h-3 w-3 text-slate-400" /> {prov.wardCount} xã/phường
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
