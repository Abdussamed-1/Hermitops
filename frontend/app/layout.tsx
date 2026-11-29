import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gönüllü Hesaplama",
  description: "Tarayıcı tabanlı gönüllü hesaplama platformu — gönüllü katkısı, operatör paneli ve x402 ödemeleri.",
  icons: { icon: "/favicon.png", apple: "/favicon.png" },
};

// Koyu temayı ilk boyamadan önce ayarla (flash yok): sistem tercihini izler.
const themeScript = `try{var m=matchMedia('(prefers-color-scheme: dark)');var set=function(){document.documentElement.classList.toggle('dark',m.matches)};set();m.addEventListener('change',set)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
