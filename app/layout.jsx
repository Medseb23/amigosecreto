import { DM_Sans, Fraunces } from 'next/font/google';
import './globals.css';

const display = Fraunces({ subsets: ['latin'], variable: '--font-display', weight: ['600', '700'] });
const body = DM_Sans({ subsets: ['latin'], variable: '--font-body' });

export const metadata = {
  title: 'Amigo Secreto',
  description: 'Sorteo de amigo secreto de verdad secreto: nadie ve el resultado, ni quien organiza.',
  robots: { index: false, follow: false },
};

export const viewport = { themeColor: '#1f4d3a', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="es-CL" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
