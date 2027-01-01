import { LegalPage, legalMetadata } from "@/components/LegalPage";
import legal from "@/content/legal.json";
import { FOREIGN, type Lang } from "@/lib/translate";

// Juridische pagina's in de andere talen: /en/levering-retourbeleid.
// Statische export: alleen de adressen hieronder bestaan; de rest geeft de 404-pagina.
export const dynamicParams = false;
export const generateStaticParams = () => FOREIGN.flatMap((page) => legal.map((p) => ({ page, sub: p.slug })));

type Props = { params: Promise<{ page: string; sub: string }> };
export async function generateMetadata({ params }: Props) {
  const { page, sub } = await params;
  return legalMetadata(sub, page as Lang);
}

export default async function Page({ params }: Props) {
  return <LegalPage slug={(await params).sub} />;
}
