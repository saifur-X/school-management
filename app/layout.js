import './globals.css';
import { Plus_Jakarta_Sans, Noto_Sans_Bengali, Fraunces } from 'next/font/google';
import PwaRegister from '../components/PwaRegister';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
});

const bengali = Noto_Sans_Bengali({
  subsets: ['bengali'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-bengali',
  display: 'swap',
});

export const metadata = {
  title: 'i MS — School Management Portal',
  description: 'i MS — Editorial modern school ERP, attendance, fees, and academic portal',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'i MS',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#16382B' },
    { media: '(prefers-color-scheme: dark)', color: '#0B1210' },
  ],
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('ui_theme');
    var isDark = saved === 'dark' || (saved !== 'light' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', !!isDark);
  } catch (e) {}
})();
`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jakarta.variable} ${fraunces.variable} ${bengali.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="bg-[#F6EFE2] text-[#16382B] min-h-screen font-sans antialiased selection:bg-[#FF3EA5]/20 selection:text-[#16382B] transition-colors duration-200">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
