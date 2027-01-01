import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, IBM_Plex_Mono } from "next/font/google";
import { preconnect } from "react-dom";
import { SHOW_BAND } from "@/lib/brand";
import "./globals.css";

// Sitenin yazıları: bir kez tanımlanır, bütün sayfalar kullanır (globals.css: font-display, font-mono,
// font-sans). Üçünde de Türkçe harfler ve grubun adındaki "Ə" var; az kalınlık, küçük dosya.
const display = Barlow_Condensed({
  subsets: ["latin", "latin-ext"],
  weight: ["600", "800"],
  variable: "--yazi-afis",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: "500",
  variable: "--yazi-liste",
});
const sans = Barlow({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "700"],
  variable: "--yazi-metin",
});

const TITLE = SHOW_BAND ? "İstekYap · LƏYSAN" : "İstekYap";
const DESCRIPTION = `${SHOW_BAND ? "LƏYSAN konserinde" : "Canlı müzikte"} şarkı iste, sözlerini oku, çalınan şarkıları değerlendir.`;

export const metadata: Metadata = {
  metadataBase: new URL("https://www.istekyap.live"),
  title: TITLE,
  description: DESCRIPTION,
  // WhatsApp / Instagram'da link paylaşılınca görünen önizleme
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    siteName: "İstekYap",
    locale: "tr_TR",
    type: "website",
  },
};

// Telefonun üst çubuğu sitenin rengini alsın
export const viewport: Viewport = {
  themeColor: "#111110",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Şarkı kapakları ve canlı bağlantı için bağlantıyı erkenden aç
  preconnect("https://i.scdn.co");
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    preconnect(process.env.NEXT_PUBLIC_SUPABASE_URL);
  }

  return (
    <html
      lang="tr"
      className={`${display.variable} ${mono.variable} ${sans.variable} h-full antialiased`}
    >
      <body
        className="flex min-h-full flex-col bg-page font-sans text-ink"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
