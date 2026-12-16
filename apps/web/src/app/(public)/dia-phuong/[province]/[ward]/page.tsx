import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { STATION_CATEGORIES } from '@tram-dan-sinh/shared';
import { ArrowLeft, MapPin, Mic, Wrench } from 'lucide-react';
import { getWardSeoBundle } from '@/lib/server-data';
import { buildWardSeoJsonLd, safeJsonLdString } from '@/lib/seo-jsonld';
import { FALLBACK_WARDS } from '@/lib/fallback-data';
import { StationCard } from '@/components/StationCard';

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
    <div className="min-h-screen bg-slate-50 pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(jsonLd) }}
      />

      <header className="bg-surface-night text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-teal-300">
            <ArrowLeft className="h-4 w-4" /> Trợ lý Giọng nói
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-station-verified px-3 py-1.5 text-xs font-extrabold text-white"
          >
            <Mic className="h-3.5 w-3.5" /> Nói tìm Trạm ngay
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 pt-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-station-verified">
            <MapPin className="h-3.5 w-3.5" /> Trạm Dân Sinh • {ward.province_name}
          </span>
          <h1 className="mt-3 text-2xl font-black text-slate-950 sm:text-3xl">
            {ward.name}, {ward.province_name}
          </h1>
          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Tra cứu quy đổi địa chỉ cũ – mới
            </h2>
            <p className="mt-1.5 font-bold text-slate-900">
              Địa bàn trước sáp nhập:{' '}
              <span className="text-station-verified">{ward.legacy_names.join(' • ')}</span>
            </p>
            {ward.merger_note && <p className="mt-1.5 text-xs text-slate-600">{ward.merger_note}</p>}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Wrench className="h-5 w-5 text-station-verified" />
            6 Nhóm Dịch Vụ Thiết Yếu tại {ward.name}
          </h2>
          <div className="flex flex-wrap gap-2">
            {STATION_CATEGORIES.map((cat) => (
              <Link
                key={cat.id}
                href={`/dich-vu/${cat.slug}/${ward.province_slug}/${ward.slug}`}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 hover:border-station-verified hover:text-station-verified"
              >
                {cat.label}
              </Link>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {stations.slice(0, 6).map((st) => (
              <StationCard key={st.id} station={st} />
            ))}
          </div>
        </section>

        {neighborWards.length > 0 && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Phường/xã lân cận tại {ward.province_name}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {neighborWards.map((nw) => (
                <Link
                  key={nw.id}
                  href={`/dia-phuong/${nw.province_slug}/${nw.slug}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-station-verified"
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
