import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: "Volunteer Compute",
  description: "Browser-based volunteer computing platform — volunteer contribution, operator console, and x402 payments.",
  icons: { icon: "/favicon.png", apple: "/favicon.png" },
};

// Koyu temayı ilk boyamadan önce ayarla (flash yok): sistem tercihini izler.
const themeScript = `try{var m=matchMedia('(prefers-color-scheme: dark)');var set=function(){document.documentElement.classList.toggle('dark',m.matches)};set();m.addEventListener('change',set)}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
