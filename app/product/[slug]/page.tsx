import { ProductPage, productMetadata } from "@/components/ProductPage";
import { products } from "@/lib/products";

// Statische export: alleen de adressen hieronder bestaan; de rest geeft de 404-pagina.
export const dynamicParams = false;
export const generateStaticParams = () => products.map((p) => ({ slug: p.slug }));

type Props = { params: Promise<{ slug: string }> };
export const generateMetadata = async ({ params }: Props) => productMetadata((await params).slug, "nl");

export default async function Page({ params }: Props) {
  return <ProductPage slug={(await params).slug} lang="nl" />;
}
