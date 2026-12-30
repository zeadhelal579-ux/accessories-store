import data from "./demo-data.json";
import type { Config, Product, Props, Gov, Group } from "./types";

export const config = data.config as Config;
export const products = data.products as Product[];
export const categories = data.categories as Group[];
export const collections = data.collections as Group[];
export const gifts = data.gifts as Props["gifts"];
export const govs = data.govs as Gov[];
const pages = data.pages as unknown as Record<string, Props["page"]>;

export function catalog(query: URLSearchParams) {
  let items = products.filter((p) => {
    const term = query.get("q")?.toLowerCase().trim();
    if (term && ![p.name, p.en, p.description, p.description_en].some((v) => v.toLowerCase().includes(term))) return false;
    if (query.get("category") && p.category !== query.get("category")) return false;
    if (query.get("collection") && p.collection !== query.get("collection")) return false;
    if (query.get("material") && p.material !== query.get("material")) return false;
    return p.variants.some((v) =>
      (!query.get("max_price") || v.price <= Number(query.get("max_price"))) &&
      (!query.get("size") || v.size === query.get("size")) &&
      (!query.get("color") || v.color === query.get("color")) &&
      (!query.get("in_stock") || v.max_quantity > 0),
    );
  });
  const price = (p: Product) => Math.min(...p.variants.map((v) => v.price));
  const sort = query.get("sort");
  if (sort === "price" || sort === "price_asc") items = items.sort((a,b) => price(a)-price(b));
  if (sort === "-price" || sort === "price_desc") items = items.sort((a,b) => price(b)-price(a));
  if (sort === "newest") items = [...items].reverse();
  const count = items.length;
  const page = Math.max(1, Number(query.get("page")) || 1);
  return {items: items.slice((page-1)*24,page*24), count};
}

export function readDemo(path: string): unknown {
  const [route, query = ""] = path.split("?");
  if (route === "store/config") return config;
  if (route === "categories") return categories;
  if (route === "collections") return collections;
  if (route === "products") return catalog(new URLSearchParams(query));
  if (route === "gift/options") return gifts;
  if (route === "geo/governorates") return govs;
  if (route === "sitemap-data") return {products: products.map(p=>p.slug), pages:Object.keys(pages)};
  if (route.startsWith("pages/")) {
    const page = pages[route.split("/")[1]];
    if (page) return page;
  }
  if (route.startsWith("products/")) {
    const [, slug, sub] = route.split("/");
    const product = products.find(p=>p.slug===slug);
    if (product) {
      if (sub === "related") return products.filter(p=>p.id!==product.id).slice(0,4);
      if (sub === "reviews") return [
        {rating:5,text:"القطعة جميلة جداً والتغليف شيك. تجربة ممتازة! (عرض)",photo:""},
        {rating:5,text:"الخامة حلوة وشكلها مطابق للصورة. (عرض)",photo:""},
        {rating:4,text:"هدية جميلة وسهلة الاختيار. (عرض)",photo:""},
      ];
      return product;
    }
  }
  throw Error("Store API 404");
}
