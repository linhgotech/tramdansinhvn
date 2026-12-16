import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { ServiceWorkerRegistrar } from '@/components/ServiceWorkerRegistrar';
import './globals.css';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://tramdansinh.vn';

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Trạm Dân Sinh — Radar Điểm Ngập Cần Thơ, Lịch Điện Nước & Gọi Thợ 3km',
    template: '%s | Trạm Dân Sinh',
  },
  description:
    'Nền tảng Radar Dân Sinh & Mạng Lưới Tiện Ích cấp phường/xã theo tọa độ GPS: xem điểm ngập triều cường TP. Cần Thơ, báo ngập 5 giây, gọi thợ uy tín 3km giá minh bạch và tra cứu 3.321 xã/phường toàn quốc.',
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
