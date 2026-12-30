// Public, published catalog URLs only.
import { read, site } from "./server";
export const dynamic = "force-dynamic";
export default async function sitemap() {
  const d = await read<{ products: string[]; pages: string[] }>("sitemap-data");
  return [
    "/",
    ...d.products.map((x) => "/p/" + x),
    ...d.pages.map((x) => "/pages/" + x),
  ].map((path) => ({ url: site + path }));
}
