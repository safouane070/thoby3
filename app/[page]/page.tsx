import { HomePage, homeMetadata } from "@/components/HomePage";
import { LegalPage, legalMetadata } from "@/components/LegalPage";
import legal from "@/content/legal.json";
import { FOREIGN, isLang } from "@/lib/translate";

// Eén map voor twee soorten adressen, want Next staat er op deze plek maar één toe: /en is de homepage in het Engels,
// /levering-retourbeleid een juridische pagina in het Nederlands.
// Statische export: alleen de adressen hieronder bestaan; de rest geeft de 404-pagina.
export const dynamicParams = false;
export const generateStaticParams = () => [...FOREIGN, ...legal.map((p) => p.slug)].map((page) => ({ page }));

type Props = { params: Promise<{ page: string }> };
export async function generateMetadata({ params }: Props) {
  const { page } = await params;
  return isLang(page) ? homeMetadata(page) : legalMetadata(page, "nl");
}

export default async function Page({ params }: Props) {
  const { page } = await params;
  return isLang(page) ? <HomePage lang={page} /> : <LegalPage slug={page} />;
}
