import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ServiceWorkerRegistrar } from '@/components/ServiceWorkerRegistrar';
import { ToastProvider } from '@/components/ui/ToastProvider';
import { AppInstallProvider } from '@/components/AppInstallHub';
import { getSiteUrl } from '@/lib/seo-jsonld';
import './globals.css';

const SITE_URL = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Trạm Dân Sinh — Trợ lý Giọng nói & Mạng lưới Trạm Neo 3km Cần Thơ',
    template: '%s | Trạm Dân Sinh',
  },
  description:
    'Nền tảng Trợ lý Giọng nói Dân sinh & Mạng lưới Trạm Neo 2 tầng theo tọa độ GPS: chạm Micro tìm cứu hộ xe, điện nước, thợ khóa, nhà thuốc trực đêm gần nhất tại TP. Cần Thơ & 34 tỉnh/thành.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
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
  themeColor: '#7C3AED',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="font-sans antialiased selection:bg-violet-200 selection:text-violet-950">
        <ToastProvider>
          <AppInstallProvider>
            <ServiceWorkerRegistrar />
            {children}
          </AppInstallProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
