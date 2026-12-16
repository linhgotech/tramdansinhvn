import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ServiceWorkerRegistrar } from '@/components/ServiceWorkerRegistrar';
import { getSiteUrl } from '@/lib/seo-jsonld';
import './globals.css';

const SITE_URL = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Trạm Dân Sinh v2.0 — Trợ lý Giọng nói & Mạng lưới Trạm Neo 3km Cần Thơ',
    template: '%s | Trạm Dân Sinh',
  },
  description:
    'Nền tảng Trợ lý Giọng nói Dân sinh & Mạng lưới Trạm Neo 2 tầng theo tọa độ GPS: bấm giữ Micro tìm cứu hộ xe, điện nước, thợ khóa, nhà thuốc trực đêm gần nhất tại TP. Cần Thơ & 34 tỉnh/thành.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Trạm Dân Sinh',
  },
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    siteName: 'Trạm Dân Sinh',
    url: SITE_URL,
  },
};

export const viewport: Viewport = {
  themeColor: '#0F766E',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="font-sans antialiased">
        <ServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}
