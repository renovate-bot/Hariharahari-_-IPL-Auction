import type { Metadata, Viewport } from 'next';
import './globals.css';
import { MiniLiveAuctionWidget } from '@/components/layout/MiniLiveAuctionWidget';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  title: 'TATA IPL 2027 Live Auction Studio',
  description: 'TATA IPL 2027 Live Television Broadcast Auction Stage.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="h-full">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800;900&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col font-sans bg-[#F6F8FC] text-[#0B1437] antialiased selection:bg-[#EAD7A8] selection:text-[#0B1437]">
        {children}
        <MiniLiveAuctionWidget />
      </body>
    </html>
  );
}
