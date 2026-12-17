import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  CATEGORY_BY_SLUG,
  DISPATCH_CATEGORIES,
  PROVINCE_BY_SLUG,
  VIETNAM_34_PROVINCES,
} from '@tram-dan-sinh/shared';
import { Mic, Radio, ShieldCheck } from 'lucide-react';
import { AppHeader } from '@/components/AppHeader';
import { AppInstallBanner } from '@/components/AppInstallHub';
import { buildLeanSeoJsonLd, safeJsonLdString } from '@/lib/seo-jsonld';

export const revalidate = 1800;

interface LeanSeoProps {
  params: Promise<{ category: string; province: string }>;
}

export async function generateStaticParams() {
  const priorityProvinces = VIETNAM_34_PROVINCES.slice(0, 5);
  const out: Array<{ category: string; province: string }> = [];
  for (const p of priorityProvinces) {
    for (const c of DISPATCH_CATEGORIES) {
      out.push({ category: c.slug, province: p.slug });
    }
  }
  return out;
}

export async function generateMetadata({ params }: LeanSeoProps): Promise<Metadata> {
  const { category: catSlug, province: provSlug } = await params;
  const cat = CATEGORY_BY_SLUG[catSlug];
  const prov = PROVINCE_BY_SLUG[provSlug];
  if (!cat || !prov) return { title: 'Không tìm thấy trang' };

  const title = `Gọi ${cat.label} tại ${prov.name} — Báo Giá 30 Giây & Khiên Giá Minh Bạch`;
  const description = `Phát sóng giọng nói 1 chạm gọi ${cat.label} gần nhất tại ${prov.name}. Khung Khiên Giá ${cat.defaultShieldMinVnd.toLocaleString('vi-VN')}đ – ${cat.defaultShieldMaxVnd.toLocaleString('vi-VN')}đ, chốt kèo nguyên tử & Reveal Details an toàn.`;

  return {
    title,
    description,
    alternates: { canonical: `/goi-tho/${cat.slug}/${prov.slug}` },
    openGraph: { title, description, url: `/goi-tho/${cat.slug}/${prov.slug}`, type: 'website' },
  };
}

export default async function LeanSeoCategoryProvincePage({ params }: LeanSeoProps) {
  const { category: catSlug, province: provSlug } = await params;
  const cat = CATEGORY_BY_SLUG[catSlug];
  const prov = PROVINCE_BY_SLUG[provSlug];
  if (!cat || !prov) notFound();

  const jsonLd = buildLeanSeoJsonLd({ category: cat, province: prov });

  return (
    <div className="min-h-[100dvh] pb-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdString(jsonLd) }}
      />

      <AppHeader active="seo" subtitle={`${cat.shortLabel} • ${prov.name}`} />

      <main className="mx-auto max-w-4xl space-y-6 px-3 pt-5 sm:px-4">
        <section className="bento-shell rounded-[28px] p-6 sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Khiên Giá Minh Bạch • Phát Sóng 30 Giây
          </span>

          <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Gọi {cat.label} tại {prov.name}
          </h1>
          <p className="mt-2 text-sm font-medium text-slate-600">{cat.description}</p>

          <div className="bento-card mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[22px] p-4">
            <div>
              <div className="text-xs font-bold text-slate-500">Khung Khiên Giá tham chiếu</div>
              <div className="mt-0.5 text-xl font-black tabular-nums text-emerald-700">
                {cat.defaultShieldMinVnd.toLocaleString('vi-VN')}đ –{' '}
                {cat.defaultShieldMaxVnd.toLocaleString('vi-VN')}đ
              </div>
              <div className="text-[11px] font-medium text-slate-500">{cat.unitLabel}</div>
            </div>

            <Link
              href={`/?category=${cat.slug}&province=${prov.slug}`}
              className="btn-cobalt inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-extrabold"
            >
              <Mic className="h-4 w-4" /> Mở Micro Phát Sóng Ngay
            </Link>
          </div>
        </section>

        <AppInstallBanner />

        <section className="bento-card space-y-3 rounded-[24px] p-5">
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-950">
            <Radio className="h-4 w-4 text-fintech-cobalt" />
            Dịch vụ phát sóng ngược khác tại {prov.name}
          </h2>
          <div className="flex flex-wrap gap-2">
            {DISPATCH_CATEGORIES.filter((c) => c.id !== cat.id).map((other) => (
              <Link
                key={other.id}
                href={`/goi-tho/${other.slug}/${prov.slug}`}
                className="btn-ceramic rounded-full px-3.5 py-2 text-xs font-bold"
              >
                {other.label}
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
