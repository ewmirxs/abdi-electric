import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'ABDI ELECTRIC — Electrical, Lighting & Smart Home',
    template: '%s | ABDI ELECTRIC',
  },
  description:
    'Shop electrical supplies, smart-home equipment, lighting, CCTV and industrial electrical products from ABDI ELECTRIC.',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  openGraph: {
    type: 'website',
    siteName: 'ABDI ELECTRIC',
    title: 'ABDI ELECTRIC — Electrical, Lighting & Smart Home',
    description:
      'Electrical supplies, smart-home equipment, lighting, CCTV and industrial products.',
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr">
      <body>{children}</body>
    </html>
  );
}
