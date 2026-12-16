import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  FLOOD_SEVERITY_META,
  SERVICE_CATEGORIES,
} from '@tram-dan-sinh/shared';
import {
  ArrowLeft,
  CalendarClock,
  Droplets,
  MapPin,
  PhoneCall,
  Radio,
  Wrench,
  Zap,
} from 'lucide-react';
import { getWardHandbookData } from '@/lib/server-data';
import { buildWardHandbookJsonLd, safeJsonLdString } from '@/lib/seo-jsonld';
import { FALLBACK_WARDS } from '@/lib/fallback-data';
import { SeoProviderRevealCard } from '@/components/SeoProviderRevealCard';

// Read-Heavy Edge ISR (Zero dependency on Render Free cold-start!)
export const revalidate = 900;

interface WardPageProps {
  params: Promise<{ province: string; ward: string }>;
}

export async function generateStaticParams() {
  return FALLBACK_WARDS.map((w) => ({
    province: w.province_slug,
    ward: w.slug,
  }));
}

export async function generateMetadata({ params }: WardPageProps): Promise<Metadata> {
  const { province, ward } = await params;
  const bundle = await getWardHandbookData(province, ward);
  if (!bundle) return { title: 'Không tìm thấy đơn vị hành chính' };

  const legacySummary = bundle.ward.legacy_names.slice(0, 3).join(', ');
  const title = `${bundle.ward.name}, ${bundle.ward.province_name}: Điểm Ngập, Lịch Điện Nước & Địa Chỉ Mới`;
  const description = `Cập nhật trực tiếp điểm ngập triều cường, lịch cắt điện/nước, quy đổi địa chỉ cũ (${legacySummary}) và gọi thợ uy tín 3km tại ${bundle.ward.name}, ${bundle.ward.province_name}.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/dia-phuong/${province}/${ward}`,
    },
    openGraph: {
      title,
      description,
      url: `/dia-phuong/${province}/${ward}`,
      type: 'website',
      locale: 'vi_VN',
      siteName: 'Trạm Dân Sinh',
    },
  };
}

export default async function WardHandbookPage({ params }: WardPageProps) {
  const { province, ward: wardSlug } = await params;
  const bundle = await getWardHandbookData(province, wardSlug);
  if (!bundle) notFound();

  const { ward, neighborWards, nearbyIncidents, nearbyProviders, schedules } = bundle;
  const jsonLd = buildWardHandbookJsonLd({
    ward,
    incidents: nearbyIncidents,
    providers: nearbyProviders,
    schedules,
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Structured Data (BreadcrumbList + FAQPage + LocalBusiness + SpecialAnnouncement) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(jsonLd) }}
      />

      <header className="bg-surface-night text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-bold text-teal-300 hover:text-teal-200"
          >
            <ArrowLeft className="h-4 w-4" /> Bản đồ Radar trực tiếp
          </Link>
          <Link
            href="/dia-phuong"
            className="rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-700"
          >
            34 Tỉnh / 3.321 Phường
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 pt-6">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <Link href="/" className="hover:text-radar-safe">
            Trang chủ
          </Link>
          <span>/</span>
          <Link href="/dia-phuong" className="hover:text-radar-safe">
            Địa phương
          </Link>
          <span>/</span>
          <Link href={`/dia-phuong#${ward.province_slug}`} className="hover:text-radar-safe">
            {ward.province_name}
          </Link>
          <span>/</span>
          <span className="font-bold text-slate-900">{ward.name}</span>
        </nav>

        {/* Hero Summary & Legacy Merger Lookup Box */}
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-radar-safe">
              <MapPin className="h-3.5 w-3.5" /> Sổ Tay Phường Số • {ward.province_name}
            </span>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold ${
                FLOOD_SEVERITY_META[ward.flood_risk_level].bgClass
              }`}
            >
              Nguy cơ ngập triều: Mức {ward.flood_risk_level}/3
            </span>
          </div>

          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            {ward.name}, {ward.province_name}
          </h1>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Tra cứu quy đổi địa chỉ cũ – mới sau sáp nhập
            </h2>
            <p className="mt-1.5 font-semibold text-slate-900">
              Đơn vị cũ liên quan:{' '}
              <span className="text-radar-safe">{ward.legacy_names.join(' • ')}</span>
            </p>
            {ward.legacy_district && (
              <p className="mt-1 text-xs text-slate-600">
                Thuộc quận/huyện trước đây: {ward.legacy_district}
              </p>
            )}
            {ward.merger_note && (
              <p className="mt-2 text-xs leading-relaxed text-slate-700">{ward.merger_note}</p>
            )}
          </div>
        </section>

        {/* Live Flood & Incident Radar around this Ward */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Radio className="h-5 w-5 text-red-600" />
              Điểm ngập &amp; Sự cố quanh {ward.name} ({nearbyIncidents.length})
            </h2>
            <Link href="/" className="text-xs font-bold text-radar-safe hover:underline">
              Mở trên Bản đồ →
            </Link>
          </div>

          {nearbyIncidents.length === 0 ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
              Hiện chưa ghi nhận điểm ngập hoặc sự cố giao thông nào quanh {ward.name}.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {nearbyIncidents.slice(0, 4).map((inc) => (
                <div
                  key={inc.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                        FLOOD_SEVERITY_META[inc.severity].bgClass
                      }`}
                    >
                      {FLOOD_SEVERITY_META[inc.severity].shortLabel}
                    </span>
                    <span className="text-xs font-bold text-radar-safe">
                      Tin cậy {Math.round(inc.live_confidence_score)}%
                    </span>
                  </div>
                  <h3 className="mt-2 font-bold text-slate-900">{inc.title}</h3>
                  <p className="mt-1 text-xs text-slate-600">{inc.address_text}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Utility Schedules: Tidal Peaks, Power & Water Outages */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
            <CalendarClock className="h-5 w-5 text-utility-water" />
            Lịch Đỉnh Triều Cường, Cắt Điện &amp; Cắt Nước
          </h2>

          {schedules.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
              Tuần này chưa ghi nhận lịch cắt điện/nước dự kiến tại {ward.name}.
            </div>
          ) : (
            <div className="space-y-3">
              {schedules.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold text-white ${
                        s.schedule_type === 'tidal_peak'
                          ? 'bg-orange-600'
                          : s.schedule_type === 'power_outage'
                            ? 'bg-utility-power'
                            : 'bg-utility-water'
                      }`}
                    >
                      {s.schedule_type === 'power_outage' ? (
                        <Zap className="h-3.5 w-3.5" />
                      ) : (
                        <Droplets className="h-3.5 w-3.5" />
                      )}
                      {s.schedule_type === 'tidal_peak'
                        ? `Đỉnh triều ${s.peak_level_cm ? `${(s.peak_level_cm / 100).toFixed(2)}m` : ''}`
                        : s.schedule_type === 'power_outage'
                          ? 'Lịch cắt điện'
                          : 'Lịch cấp nước'}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      Nguồn: {s.source_name}
                    </span>
                  </div>
                  <h3 className="mt-2 font-bold text-slate-900">{s.title}</h3>
                  <p className="mt-1 text-xs text-slate-700">
                    <strong>Khu vực ảnh hưởng:</strong> {s.affected_area}
                  </p>
                  {s.notes && <p className="mt-1 text-xs text-slate-600">{s.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 8 Essential Service Links + Top Nearby Verified Providers */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-radar-safe" />
            <h2 className="text-lg font-extrabold text-slate-900">
              Trạm Gọi Thợ Uy Tín 3km quanh {ward.name}
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {SERVICE_CATEGORIES.map((svc) => (
              <Link
                key={svc.id}
                href={`/tho-uy-tin/${svc.slug}/${ward.province_slug}/${ward.slug}`}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-800 shadow-xs transition hover:border-radar-safe hover:text-radar-safe"
              >
                {svc.label}
              </Link>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {nearbyProviders.slice(0, 6).map((provider) => (
              <SeoProviderRevealCard key={provider.id} provider={provider} />
            ))}
          </div>
        </section>

        {/* Emergency Contacts & Neighbor Wards Internal Linking */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-teal-300">
              <PhoneCall className="h-4 w-4" /> Đường dây nóng {ward.name}
            </h2>
            <ul className="mt-3 space-y-2 text-xs">
              {ward.emergency_contacts.map((c) => (
                <li
                  key={`${c.label}-${c.phone}`}
                  className="flex items-center justify-between rounded-xl bg-slate-800 px-3 py-2"
                >
                  <span>{c.label}</span>
                  <a href={`tel:${c.phone}`} className="font-extrabold text-teal-300">
                    {c.phone}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-slate-500">
              Các phường/xã lân cận tại {ward.province_name}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {neighborWards.map((nw) => (
                <Link
                  key={nw.id}
                  href={`/dia-phuong/${nw.province_slug}/${nw.slug}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:border-radar-safe hover:text-radar-safe"
                >
                  {nw.name}
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
