import type { Metadata, Viewport } from "next";
import { Geist, Reem_Kufi } from "next/font/google";
import "./globals.css";
import { StoreProvider } from "@/components/StoreProvider";
import { ReadingDirection } from "@/components/ReadingDirection";
import { Header } from "@/components/Header";
import { CartDrawerLazy } from "@/components/CartDrawerLazy";
import { CheckoutFooter, Footer } from "@/components/Footer";
import { FooterGate } from "@/components/FooterGate";
import { EmblemShape } from "@/components/Brand";
import { SITE_LIVE, baseOpenGraph } from "@/lib/seo";
import { LANGS, LANG_KEY } from "@/lib/translate";
import site from "@/content/site.json";

// Draait vóór de eerste paint. Winkel: het adres bepaalt de taal; wie eerder zelf een taal koos en op een Nederlands adres
// komt, gaat door naar zijn eigen taal (Google heeft geen opslag en ziet dus elk adres gewoon). Afrekenen heeft één adres en wacht
// met tonen tot de vertaling er staat: geen flits Nederlands. Lukt dat niet, dan verschijnt de pagina na 2,5 s alsnog.
const pickLanguage = `try{var k="${LANG_KEY}",L=${JSON.stringify(LANGS.map(([code]) => code).filter((c) => c !== "nl"))},h=document.documentElement,p=location.pathname,f=p.split("/")[1],o=localStorage.getItem(k),w=function(){h.dataset.wait="";setTimeout(function(){delete h.dataset.wait},2500)};if(f=="afrekenen"){var l=new URLSearchParams(location.search).get("lang")||sessionStorage.getItem(k)||o;if(L.indexOf(l)>-1)w()}else if(L.indexOf(f)>-1)sessionStorage.setItem(k,f);else if(L.indexOf(o)>-1){w();location.replace("/"+o+(p=="/"?"":p)+location.search+location.hash)}else sessionStorage.setItem(k,"nl")}catch(e){}`;

// Geist voor alles: koppen, tekst, labels en cijfers. Eén letter houdt het rustig.
// Reem Kufi alleen voor de Arabische groet (kufi, net als het logo); niet voorgeladen, want hij staat niet bovenaan.
const text = Geist({ variable: "--face-text", subsets: ["latin"] });
const kufi = Reem_Kufi({ variable: "--face-kufi", subsets: ["arabic"], weight: "500", preload: false });

export const metadata: Metadata = {
  // Zonder dit wijzen OG-/deelafbeeldingen naar localhost.
  metadataBase: new URL("https://thoby3.com"),
  title: { default: site.seo.title, template: "%s | THOBY3" },
  description: site.seo.description,
  applicationName: "THOBY3",
  // Geen automatische browservertaling: die vervangt tekst waar React bij moet, en dan bevriest de prijs op de bestelknop.
  other: { google: "notranslate" },
  openGraph: baseOpenGraph,
  twitter: { card: "summary_large_image" },
  robots: SITE_LIVE ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl" dir="ltr" className={`${text.variable} ${kufi.variable} antialiased`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: pickLanguage }} /></head>
      <body className="min-h-dvh flex flex-col">
        <EmblemShape />
        <a href="#inhoud" className="sr-only z-[70] bg-ink px-4 py-3 text-sm text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Naar de inhoud</a>
        <StoreProvider>
          <ReadingDirection>
            <Header />
            <main id="inhoud" className="flex-1">{children}</main>
            <FooterGate full={<Footer />} checkout={<CheckoutFooter />} />
            <CartDrawerLazy />
          </ReadingDirection>
        </StoreProvider>
      </body>
    </html>
  );
}
