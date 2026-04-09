import { Playfair_Display, Inter } from 'next/font/google';
import './globals.css';
import BottomNav from './components/BottomNav';

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  style: ['normal', 'italic'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata = {
  title: 'Thought Thread',
  description: 'A private AI-powered thought journal that clusters your thinking into patterns.',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable} h-full`}>
      <body style={{ minHeight: '100vh', margin: 0 }}>
        {/* Fixed gradient background */}
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', zIndex: -1,
          background: 'linear-gradient(135deg, #e8e4f8 0%, #d4c9f5 25%, #c5b8f0 50%, #b8a8eb 75%, #a896e8 100%)',
        }} />

        {/* Orb 1 — top right */}
        <div style={{
          position: 'fixed', top: '-100px', right: '-100px',
          width: '400px', height: '400px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(167,139,250,0.4), transparent)',
          filter: 'blur(60px)', pointerEvents: 'none', zIndex: 0,
        }} />

        {/* Orb 2 — bottom left */}
        <div style={{
          position: 'fixed', bottom: '100px', left: '-100px',
          width: '350px', height: '350px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(139,92,246,0.3), transparent)',
          filter: 'blur(80px)', pointerEvents: 'none', zIndex: 0,
        }} />

        {/* Orb 3 — mid center */}
        <div style={{
          position: 'fixed', top: '40%', left: '30%',
          width: '300px', height: '300px', borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(196,181,253,0.2), transparent)',
          filter: 'blur(70px)', pointerEvents: 'none', zIndex: 0,
        }} />

        {/* Centered 430px app column */}
        <div style={{
          maxWidth: '430px', width: '100%', margin: '0 auto',
          minHeight: '100vh', position: 'relative', zIndex: 1,
        }}>
          <main className="px-5 pb-28">
            {children}
          </main>
          <BottomNav />
        </div>
      </body>
    </html>
  );
}
