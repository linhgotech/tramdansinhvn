import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CATEGORY_BY_SLUG, STATION_CATEGORIES } from '@tram-dan-sinh/shared';
import { ArrowLeft, Mic, ShieldCheck } from 'lucide-react';
import { getWardSeoBundle } from '@/lib/server-data';
import { buildCategoryWardSeoJsonLd, safeJsonLdString } from '@/lib/seo-jsonld';
import { FALLBACK_WARDS } from '@/lib/fallback-data';
import { AppHeader } from '@/components/AppHeader';
import { AppInstallBanner } from '@/components/AppInstallHub';
import { PaginatedStationsSection } from '@/components/PaginatedStationsSection';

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
    <div className="min-h-[100dvh] pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(jsonLd) }}
      />

      <AppHeader active="wards" subtitle={`${cat.shortLabel} • ${ward.name}`} />

      <main className="mx-auto max-w-6xl space-y-6 px-3 pt-5 sm:px-4">
        <section className="glass-panel rounded-[30px] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              href={`/dia-phuong/${ward.province_slug}/${ward.slug}`}
              className="btn-luminous-pearl inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-luminous-violet" /> {ward.name}
            </Link>

            <Link
              href="/"
              className="btn-luminous-violet inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-extrabold"
            >
              <Mic className="h-3.5 w-3.5" /> Nói tìm nhanh
            </Link>
          </div>

          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-teal-500/15 px-3 py-1 text-xs font-extrabold text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> Trạm Neo 2 Tầng • Trust Score
            Minh Bạch
          </span>

          <h1 className="mt-2.5 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            {cat.label} tại {ward.name}, {ward.province_name}
          </h1>
          <p className="mt-2 text-xs font-medium text-slate-600 sm:text-sm">{cat.description}</p>
          <p className="mt-2 text-xs font-extrabold text-slate-800">
            Khung giá tham khảo:{' '}
            <span className="text-teal-700">{cat.typicalPriceRange}</span>
          </p>
        </section>

        <AppInstallBanner />

        <section className="glass-panel rounded-[28px] p-5 sm:p-6">
          <PaginatedStationsSection stations={stations} />
        </section>

        <section className="glass-card space-y-3 rounded-[24px] p-5">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-500">
            Các nhóm dịch vụ khác tại {ward.name}
          </h2>
          <div className="flex flex-wrap gap-2">
            {STATION_CATEGORIES.filter((c) => c.id !== cat.id).map((other) => (
              <Link
                key={other.id}
                href={`/dich-vu/${other.slug}/${ward.province_slug}/${ward.slug}`}
                className="btn-luminous-pearl rounded-full px-3.5 py-1.5 text-xs font-extrabold"
              >
                {other.label}
              </Link>
            ))}
          </div>
          {neighborWards.length > 0 && (
            <div className="border-t border-white/75 pt-3">
              <p className="text-xs font-extrabold text-slate-600">
                {cat.shortLabel} tại các phường lân cận:
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {neighborWards.map((nw) => (
                  <Link
                    key={nw.id}
                    href={`/dich-vu/${cat.slug}/${nw.province_slug}/${nw.slug}`}
                    className="rounded-full bg-white/80 px-3 py-1 text-xs font-extrabold text-luminous-violet shadow-xs hover:bg-violet-50"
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
