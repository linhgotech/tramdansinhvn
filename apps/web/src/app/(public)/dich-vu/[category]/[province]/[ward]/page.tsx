import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATEGORY_BY_SLUG, STATION_CATEGORIES } from '@tram-dan-sinh/shared';
import { ArrowLeft, Mic, ShieldCheck } from 'lucide-react';
import { getWardSeoBundle } from '@/lib/server-data';
import { buildCategoryWardSeoJsonLd, safeJsonLdString } from '@/lib/seo-jsonld';
import { FALLBACK_WARDS } from '@/lib/fallback-data';
import { StationCard } from '@/components/StationCard';

export const revalidate = 1800;

interface CategoryWardProps {
  params: Promise<{ category: string; province: string; ward: string }>;
}

export async function generateStaticParams() {
  const params: Array<{ category: string; province: string; ward: string }> = [];
  for (const w of FALLBACK_WARDS.slice(0, 4)) {
    for (const c of STATION_CATEGORIES.slice(0, 4)) {
      params.push({ category: c.slug, province: w.province_slug, ward: w.slug });
    }
  }
  return params;
}

export async function generateMetadata({ params }: CategoryWardProps): Promise<Metadata> {
  const { category: catSlug, province, ward } = await params;
  const cat = CATEGORY_BY_SLUG[catSlug];
  if (!cat) return { title: 'Không tìm thấy dịch vụ' };

  const bundle = await getWardSeoBundle(province, ward, cat.id);
  if (!bundle) return { title: 'Không tìm thấy khu vực' };

  const title = `Top ${cat.label} Uy Tín tại ${bundle.ward.name}, ${bundle.ward.province_name}`;
  const description = `Danh sách Trạm Neo Tầng 1 & Điểm tham khảo nhóm ${cat.label} gần ${bundle.ward.name}, ${bundle.ward.province_name}. Khung giá ${cat.typicalPriceRange}, Trust Score minh bạch & đánh giá hậu cuộc gọi.`;

  return {
    title,
    description,
    alternates: { canonical: `/dich-vu/${catSlug}/${province}/${ward}` },
    openGraph: { title, description, url: `/dich-vu/${catSlug}/${province}/${ward}`, type: 'website' },
  };
}

export default async function CategoryWardSeoPage({ params }: CategoryWardProps) {
  const { category: catSlug, province, ward: wardSlug } = await params;
  const cat = CATEGORY_BY_SLUG[catSlug];
  if (!cat) notFound();

  const bundle = await getWardSeoBundle(province, wardSlug, cat.id);
  if (!bundle) notFound();

  const { ward, stations, neighborWards } = bundle;
  const jsonLd = buildCategoryWardSeoJsonLd({ category: cat, ward, stations });

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(jsonLd) }}
      />

      <header className="bg-surface-night text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link
            href={`/dia-phuong/${ward.province_slug}/${ward.slug}`}
            className="inline-flex items-center gap-2 text-sm font-bold text-teal-300"
          >
            <ArrowLeft className="h-4 w-4" /> {ward.name}
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-station-verified px-3 py-1.5 text-xs font-extrabold text-white"
          >
            <Mic className="h-3.5 w-3.5" /> Nói tìm nhanh
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 pt-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-station-verified-bg px-3 py-1 text-xs font-bold text-station-verified">
            <ShieldCheck className="h-3.5 w-3.5" /> Trạm Neo 2 Tầng • Trust Score Minh Bạch
          </span>
          <h1 className="mt-3 text-2xl font-black text-slate-950 sm:text-3xl">
            {cat.label} tại {ward.name}, {ward.province_name}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{cat.description}</p>
          <p className="mt-2 text-xs font-bold text-slate-700">
            Khung giá tham khảo: <span className="text-station-verified">{cat.typicalPriceRange}</span>
          </p>
        </section>

        <section className="grid gap-3 md:grid-cols-2">
          {stations.map((st) => (
            <StationCard key={st.id} station={st} />
          ))}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
            Các nhóm dịch vụ khác tại {ward.name}
          </h2>
          <div className="flex flex-wrap gap-2">
            {STATION_CATEGORIES.filter((c) => c.id !== cat.id).map((other) => (
              <Link
                key={other.id}
                href={`/dich-vu/${other.slug}/${ward.province_slug}/${ward.slug}`}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-station-verified"
              >
                {other.label}
              </Link>
            ))}
          </div>
          {neighborWards.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-bold text-slate-500">
                {cat.shortLabel} tại các phường lân cận:
              </p>
              <div className="mt-1.5 flex flex-wrap gap-3">
                {neighborWards.map((nw) => (
                  <Link
                    key={nw.id}
                    href={`/dich-vu/${cat.slug}/${nw.province_slug}/${nw.slug}`}
                    className="text-xs font-bold text-station-verified hover:underline"
                  >
                    {nw.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
