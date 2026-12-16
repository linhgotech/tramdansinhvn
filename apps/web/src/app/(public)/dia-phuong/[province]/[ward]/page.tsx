import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { STATION_CATEGORIES } from '@tram-dan-sinh/shared';
import { MapPin, Mic, Wrench } from 'lucide-react';
import { getWardSeoBundle } from '@/lib/server-data';
import { buildWardSeoJsonLd, safeJsonLdString } from '@/lib/seo-jsonld';
import { FALLBACK_WARDS } from '@/lib/fallback-data';
import { AppHeader } from '@/components/AppHeader';
import { AppInstallBanner } from '@/components/AppInstallHub';
import { PaginatedStationsSection } from '@/components/PaginatedStationsSection';

export const revalidate = 900;

interface WardPageProps {
  params: Promise<{ province: string; ward: string }>;
}

export async function generateStaticParams() {
  return FALLBACK_WARDS.map((w) => ({ province: w.province_slug, ward: w.slug }));
}

export async function generateMetadata({ params }: WardPageProps): Promise<Metadata> {
  const { province, ward } = await params;
  const bundle = await getWardSeoBundle(province, ward);
  if (!bundle) return { title: 'Không tìm thấy xã/phường' };

  const title = `${bundle.ward.name}, ${bundle.ward.province_name}: Trạm Neo 24/7 & Quy Đổi Địa Chỉ Mới`;
  const description = `Tìm nhanh cứu hộ xe, điện nước, thợ khóa, nhà thuốc trực đêm và tra cứu sáp nhập (${bundle.ward.legacy_names.slice(0, 3).join(', ')}) tại ${bundle.ward.name}, ${bundle.ward.province_name}.`;

  return {
    title,
    description,
    alternates: { canonical: `/dia-phuong/${province}/${ward}` },
    openGraph: { title, description, url: `/dia-phuong/${province}/${ward}`, type: 'website' },
  };
}

export default async function WardSeoPage({ params }: WardPageProps) {
  const { province, ward: wardSlug } = await params;
  const bundle = await getWardSeoBundle(province, wardSlug);
  if (!bundle) notFound();

  const { ward, neighborWards, stations } = bundle;
  const jsonLd = buildWardSeoJsonLd({ ward, stations });

  return (
    <div className="min-h-[100dvh] pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(jsonLd) }}
      />

      <AppHeader active="wards" subtitle={`${ward.name} • ${ward.province_name}`} />

      <main className="mx-auto max-w-6xl space-y-6 px-3 pt-5 sm:px-4">
        <section className="glass-panel rounded-[30px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1 text-xs font-extrabold text-teal-800 shadow-xs">
              <MapPin className="h-3.5 w-3.5 text-luminous-violet" /> Trạm Dân Sinh •{' '}
              {ward.province_name}
            </span>
            <Link
              href="/"
              className="btn-luminous-violet inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold"
            >
              <Mic className="h-3.5 w-3.5" /> Nói tìm Trạm ngay
            </Link>
          </div>

          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            {ward.name}, {ward.province_name}
          </h1>

          <div className="glass-row mt-4 rounded-[22px] p-4 text-sm">
            <h2 className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Tra cứu quy đổi địa chỉ cũ – mới
            </h2>
            <p className="mt-1.5 font-extrabold text-slate-950">
              Địa bàn trước sáp nhập:{' '}
              <span className="text-luminous-violet">{ward.legacy_names.join(' • ')}</span>
            </p>
            {ward.merger_note && (
              <p className="mt-1.5 text-xs font-medium text-slate-600">{ward.merger_note}</p>
            )}
          </div>
        </section>

        <AppInstallBanner />

        <section className="glass-panel space-y-4 rounded-[28px] p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-black text-slate-950 sm:text-lg">
            <span className="icon-orb-violet flex h-8 w-8 items-center justify-center rounded-full">
              <Wrench className="h-4 w-4 text-luminous-violet" />
            </span>
            6 Nhóm Dịch Vụ Thiết Yếu tại {ward.name}
          </h2>
          <div className="flex flex-wrap gap-2">
            {STATION_CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                href={`/dich-vu/${cat.slug}/${ward.province_slug}/${ward.slug}`}
                className="btn-luminous-pearl rounded-full px-3.5 py-2 text-xs font-extrabold"
              >
                {cat.label}
              </Link>
            ))}
          </div>

          <PaginatedStationsSection stations={stations} />
        </section>

        {neighborWards.length > 0 && (
          <section className="glass-card rounded-[24px] p-5">
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
              Phường/xã lân cận tại {ward.province_name}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {neighborWards.map((nw) => (
                <Link
                  key={nw.id}
                  href={`/dia-phuong/${nw.province_slug}/${nw.slug}`}
                  className="btn-luminous-pearl rounded-full px-3.5 py-1.5 text-xs font-extrabold"
                >
                  {nw.name}
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
