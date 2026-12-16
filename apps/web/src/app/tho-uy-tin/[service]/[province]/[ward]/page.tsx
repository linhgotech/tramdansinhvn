import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SERVICE_BY_SLUG, SERVICE_CATEGORIES } from '@tram-dan-sinh/shared';
import { ArrowLeft, ShieldCheck, Wrench } from 'lucide-react';
import { getWardHandbookData } from '@/lib/server-data';
import { buildServiceWardJsonLd, safeJsonLdString } from '@/lib/seo-jsonld';
import { FALLBACK_WARDS } from '@/lib/fallback-data';
import { SeoProviderRevealCard } from '@/components/SeoProviderRevealCard';

export const revalidate = 1800;

interface ServiceWardPageProps {
  params: Promise<{ service: string; province: string; ward: string }>;
}

export async function generateStaticParams() {
  // Pre-build top priority flood_rescue & plumbing_electrical pages for Can Tho
  const priorityServices = ['cuu-ho-xe-ngap', 'tho-dien-nuoc', 'tho-khoa-24h', 'nha-thuoc-truc-dem'];
  const params: Array<{ service: string; province: string; ward: string }> = [];
  for (const w of FALLBACK_WARDS.slice(0, 4)) {
    for (const s of priorityServices) {
      params.push({ service: s, province: w.province_slug, ward: w.slug });
    }
  }
  return params;
}

export async function generateMetadata({ params }: ServiceWardPageProps): Promise<Metadata> {
  const { service: serviceSlug, province, ward } = await params;
  const service = SERVICE_BY_SLUG[serviceSlug];
  if (!service) return { title: 'Không tìm thấy dịch vụ' };

  const bundle = await getWardHandbookData(province, ward, service.id);
  if (!bundle) return { title: 'Không tìm thấy khu vực' };

  const title = `Top ${service.label} Uy Tín tại ${bundle.ward.name}, ${bundle.ward.province_name} (Giá Minh Bạch)`;
  const description = `Danh bạ ${service.label} gần ${bundle.ward.name}, ${bundle.ward.province_name} trong bán kính 3km. Khung giá niêm yết ${service.typicalPriceRange}, khoảng cách GPS thực và đánh giá xác thực cuộc gọi.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/tho-uy-tin/${serviceSlug}/${province}/${ward}`,
    },
    openGraph: {
      title,
      description,
      url: `/tho-uy-tin/${serviceSlug}/${province}/${ward}`,
      type: 'website',
      locale: 'vi_VN',
      siteName: 'Trạm Dân Sinh',
    },
  };
}

export default async function ServiceWardSeoPage({ params }: ServiceWardPageProps) {
  const { service: serviceSlug, province, ward: wardSlug } = await params;
  const service = SERVICE_BY_SLUG[serviceSlug];
  if (!service) notFound();

  const bundle = await getWardHandbookData(province, wardSlug, service.id);
  if (!bundle) notFound();

  const { ward, nearbyProviders, neighborWards } = bundle;
  const jsonLd = buildServiceWardJsonLd({
    service,
    ward,
    providers: nearbyProviders,
  });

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
            <ArrowLeft className="h-4 w-4" /> Sổ tay {ward.name}
          </Link>
          <Link href="/" className="rounded-xl bg-radar-safe px-3 py-1.5 text-xs font-bold text-white">
            Bản đồ Radar
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 pt-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <span className="inline-flex items-center gap-1 rounded-full bg-radar-safe-bg px-3 py-1 text-xs font-bold text-radar-safe">
            <ShieldCheck className="h-3.5 w-3.5" /> Trạm Gọi Thợ 3km • Giá Niêm Yết
          </span>
          <h1 className="mt-3 text-2xl font-black text-slate-950 sm:text-3xl">
            {service.label} uy tín tại {ward.name}, {ward.province_name}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{service.description}</p>
          <p className="mt-2 text-xs font-semibold text-slate-700">
            Khung giá tham khảo khu vực: <span className="text-radar-safe">{service.typicalPriceRange}</span>
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <Wrench className="h-5 w-5 text-radar-safe" />
            Danh sách thợ gần {ward.name} ({nearbyProviders.length})
          </h2>

          {nearbyProviders.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
              Hiện chưa có thợ thuộc nhóm <strong>{service.label}</strong> đăng ký tại {ward.name}.
              Bạn có thể mở bản đồ Radar để mở rộng bán kính tìm kiếm 10km.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {nearbyProviders.map((provider) => (
                <SeoProviderRevealCard key={provider.id} provider={provider} />
              ))}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">
            Các dịch vụ thiết yếu khác tại {ward.name}
          </h2>
          <div className="flex flex-wrap gap-2">
            {SERVICE_CATEGORIES.filter((s) => s.id !== service.id).map((other) => (
              <Link
                key={other.id}
                href={`/tho-uy-tin/${other.slug}/${ward.province_slug}/${ward.slug}`}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-radar-safe"
              >
                {other.label}
              </Link>
            ))}
          </div>
          {neighborWards.length > 0 && (
            <div className="pt-3">
              <h3 className="text-xs font-bold text-slate-500">
                {service.shortLabel} tại các phường lân cận:
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {neighborWards.map((nw) => (
                  <Link
                    key={nw.id}
                    href={`/tho-uy-tin/${service.slug}/${nw.province_slug}/${nw.slug}`}
                    className="text-xs font-semibold text-radar-safe hover:underline"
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
