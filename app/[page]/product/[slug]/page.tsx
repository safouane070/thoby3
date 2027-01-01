import { ProductPage, productMetadata } from "@/components/ProductPage";
import { products } from "@/lib/products";
import { FOREIGN, type Lang } from "@/lib/translate";

// Producten in de andere talen: /en/product/white-desert.
// Statische export: alleen de adressen hieronder bestaan; de rest geeft de 404-pagina.
export const dynamicParams = false;
export const generateStaticParams = () => FOREIGN.flatMap((page) => products.map((p) => ({ page, slug: p.slug })));

type Props = { params: Promise<{ page: string; slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { page, slug } = await params;
  return productMetadata(slug, page as Lang);
}

export default async function Page({ params }: Props) {
  const { page, slug } = await params;
  return <ProductPage slug={slug} lang={page as Lang} />;
}
