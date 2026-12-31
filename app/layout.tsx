import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { preconnect } from "react-dom";
import { AT_VENUE, SHOW_BAND, VENUE } from "@/lib/brand";
import "./globals.css";

// Sitenin tek yazı tipi: bir kez tanımlanır, bütün sayfalar kullanır
const font = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"],
  display: "swap",
});

const TITLE = `İstekYap · ${SHOW_BAND ? "LƏYSAN" : VENUE}`;
const DESCRIPTION = `${SHOW_BAND ? "LƏYSAN konserinde" : AT_VENUE} şarkı iste, sözlerini oku, çalınan şarkıları değerlendir.`;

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
  themeColor: "#121110",
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Şarkı kapakları ve canlı bağlantı için bağlantıyı erkenden aç
  preconnect("https://i.scdn.co");
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    preconnect(process.env.NEXT_PUBLIC_SUPABASE_URL);
  }

  return (
    <html lang="tr" className="h-full antialiased">
      <body
        className={`${font.className} flex min-h-full flex-col bg-page text-ink`}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
