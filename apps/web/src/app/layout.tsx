import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/auth-provider';

export const metadata: Metadata = {
  title: {
    default: 'عبدی الکتریک | تجهیزات برق، روشنایی و خانه هوشمند',
    template: '%s | عبدی الکتریک',
  },
  description:
    'فروشگاه تخصصی تجهیزات برق، روشنایی، خانه هوشمند، دوربین مداربسته و تجهیزات صنعتی عبدی الکتریک.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  openGraph: {
    type: 'website',
    siteName: 'ABDI ELECTRIC',
    title: 'عبدی الکتریک | تجهیزات برق و خانه هوشمند',
    description:
      'تجهیزات برق، روشنایی، خانه هوشمند، امنیت و محصولات صنعتی.',
    locale: 'fa_IR',
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body><AuthProvider>{children}</AuthProvider></body>
    </html>
  );
}
