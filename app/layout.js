import './globals.css';
import { Plus_Jakarta_Sans, Noto_Sans_Bengali, Fraunces } from 'next/font/google';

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
  title: 'EduAdmin Pro — School Management System',
  description: 'Editorial modern school ERP, attendance, fees, and academic portal',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${fraunces.variable} ${bengali.variable}`}>
      <body className="bg-[#F6EFE2] text-[#16382B] min-h-screen font-sans antialiased selection:bg-[#FF3EA5]/20 selection:text-[#16382B]">
        {children}
      </body>
    </html>
  );
}
