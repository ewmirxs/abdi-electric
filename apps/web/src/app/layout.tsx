import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: { default: 'Atelier — Objects for considered living', template: '%s | Atelier' }, description: 'Thoughtfully selected essentials for everyday rituals. Discover considered design, lasting materials and enduring forms.', metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'), openGraph: { type: 'website', siteName: 'Atelier', title: 'Atelier — Objects for considered living', description: 'A considered collection for everyday living.' }, robots: { index: true, follow: true } };
export default function RootLayout({ children }: Readonly<{children: React.ReactNode}>) { return <html lang="en" dir="ltr"><body>{children}</body></html>; }
