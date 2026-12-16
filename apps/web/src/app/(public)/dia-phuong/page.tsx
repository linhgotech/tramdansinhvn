import type { Metadata } from 'next';
import { TOTAL_NATIONAL_WARDS } from '@tram-dan-sinh/shared';
import { Building2, Radio } from 'lucide-react';
import { getIndexedWardsForProvince } from '@/lib/server-data';
import { AppHeader } from '@/components/AppHeader';
import { AppInstallBanner } from '@/components/AppInstallHub';
import { WardSearchBox } from '@/components/WardSearchBox';
import { PaginatedProvincesGrid } from '@/components/PaginatedProvincesGrid';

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
    <div className="min-h-[100dvh] pb-16">
      <AppHeader
        active="wards"
        subtitle={`34 Tỉnh/Thành • ${TOTAL_NATIONAL_WARDS.toLocaleString('vi-VN')} Xã/Phường`}
      />

      <main className="mx-auto max-w-6xl space-y-7 px-3 pt-5 sm:px-4">
        <section className="glass-panel rounded-[30px] p-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-extrabold text-teal-800 shadow-xs">
            <Radio className="h-3.5 w-3.5 text-luminous-violet" />
            34 Tỉnh/Thành • {TOTAL_NATIONAL_WARDS.toLocaleString('vi-VN')} Xã/Phường Mới
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Tra Cứu 3.321 Xã/Phường Mới &amp; Trạm Neo Địa Bàn
          </h1>
          <p className="mt-1.5 max-w-3xl text-xs font-medium leading-relaxed text-slate-600 sm:text-sm">
            Quy đổi tên phường/xã cũ – mới sau sáp nhập và xem danh sách Trạm Neo Xác Thực Tầng 1
            gần bạn. Giai đoạn 1 trọng tâm tại <strong className="text-slate-950">TP. Cần Thơ</strong>.
          </p>
        </section>

        <AppInstallBanner />

        <section className="glass-panel space-y-4 rounded-[28px] p-5 sm:p-6">
          <h2 className="text-base font-black text-slate-950 sm:text-lg">
            Phường trọng điểm TP. Cần Thơ (Giai đoạn 1)
          </h2>
          <WardSearchBox wards={canThoWards} />
        </section>

        <section className="glass-panel space-y-4 rounded-[28px] p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-black text-slate-950 sm:text-lg">
            <span className="icon-orb-aqua flex h-8 w-8 items-center justify-center rounded-full">
              <Building2 className="h-4 w-4 text-teal-700" />
            </span>
            Mạng lưới 34 Tỉnh/Thành Toàn Quốc
          </h2>
          <PaginatedProvincesGrid />
        </section>
      </main>
    </div>
  );
}
