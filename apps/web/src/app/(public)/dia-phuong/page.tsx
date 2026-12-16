import type { Metadata } from 'next';
import Link from 'next/link';
import { TOTAL_NATIONAL_WARDS, VIETNAM_34_PROVINCES } from '@tram-dan-sinh/shared';
import { ArrowLeft, Building2, MapPin, Radio } from 'lucide-react';
import { getIndexedWardsForProvince } from '@/lib/server-data';
import { WardSearchBox } from '@/components/WardSearchBox';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Danh bạ 34 Tỉnh Thành & 3.321 Xã Phường Mới — Trạm Dân Sinh',
  description:
    'Tra cứu địa chỉ xã/phường cũ – mới sau sáp nhập cho 34 tỉnh/thành & 3.321 xã/phường Việt Nam, kèm Trạm Neo 2 tầng uy tín tại TP. Cần Thơ.',
  alternates: { canonical: '/dia-phuong' },
};

export default async function ProvincesDirectoryPage() {
  const canThoWards = await getIndexedWardsForProvince('can-tho');

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="bg-surface-night text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-teal-300 hover:text-teal-200"
          >
            <ArrowLeft className="h-4 w-4" /> Trợ lý Giọng nói
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-900/70 px-3 py-1 text-xs font-bold text-teal-200">
            <Radio className="h-3.5 w-3.5" /> 34 Tỉnh/Thành •{' '}
            {TOTAL_NATIONAL_WARDS.toLocaleString('vi-VN')} Xã/Phường
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 pt-8">
        <section className="space-y-2">
          <h1 className="text-2xl font-black text-slate-950 sm:text-3xl">
            Tra Cứu 3.321 Xã/Phường Mới &amp; Trạm Neo Địa Bàn
          </h1>
          <p className="max-w-3xl text-sm text-slate-600">
            Quy đổi tên phường/xã cũ – mới và xem danh sách Trạm Neo Xác Thực Tầng 1 gần bạn. Giai
            đoạn 1 trọng tâm tại <strong className="text-slate-900">TP. Cần Thơ</strong>.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Phường trọng điểm TP. Cần Thơ (Giai đoạn 1)
          </h2>
          <WardSearchBox wards={canThoWards} />
        </section>

        <section className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Building2 className="h-5 w-5 text-station-verified" />
            Mạng lưới 34 Tỉnh/Thành Toàn Quốc
          </h2>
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
                    ? 'border-station-verified bg-teal-50/70 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-extrabold text-slate-900">{prov.name}</span>
                  {prov.isPhase1Launch && (
                    <span className="rounded-full bg-station-verified px-2 py-0.5 text-[10px] font-bold text-white">
                      LIVE
                    </span>
                  )}
                </div>
                <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-600">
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
