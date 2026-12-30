// SSR entry for public products and per-session shopping screens.
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { read, site } from "../server";
import type {
  Group,
  Config,
  Catalog,
  Product,
  Review,
  Props,
  Gov,
} from "../types";
import Store from "../Store";
type Route = {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<Record<string, string>>;
};
async function detail<T>(path: string) {
  try {
    return await read<T>(path);
  } catch (e) {
    if (e instanceof Error && e.message.endsWith("404")) notFound();
    throw e;
  }
}
export async function generateMetadata({ params }: Route) {
  const { path = [] } = await params;
  const config = await read<Config>("store/config");
  const p =
    path[0] === "p" && /^[\w-]+$/.test(path[1])
      ? await detail<Product>("products/" + path[1])
      : null;
  const en = (await cookies()).get("lang")?.value === "en";
  return {
    title:
      (p ? (en ? p.en : p.name) : en ? "Jewelry & gifts" : "إكسسوارات وهدايا") +
      " | " +
      config.name,
    description: p
      ? en
        ? p.description_en
        : p.description
      : "اكتشفي السلاسل والأقراط والأساور والخواتم، مع توصيل لكل مصر.",
    robots: { index: !path.length || ["p", "c", "pages"].includes(path[0]) },
  };
}
export default async function Page({ params, searchParams }: Route) {
  const { path: parts = [] } = await params,
    path = parts.join("/"),
    [kind, slug] = parts,
    query = await searchParams;
  if (
    !/^(|c\/[\w-]+|search|p\/[\w-]+|cart|checkout|payment\/result|orders\/\w+\/(thanks|pay)|track|gift\/(finder|builder)|wishlist|review\/[\w:.-]+|pages\/[\w-]+|account\/(login|orders(?:\/\w+)?|addresses|profile))$/.test(
      path,
    )
  )
    notFound();
  const filter = new URLSearchParams();
  for (const k of [
    "page",
    "q",
    "sort",
    "category",
    "collection",
    "in_stock",
    "max_price",
    "size",
    "color",
    "material",
  ])
    if (typeof query[k] === "string" && query[k].length <= 100)
      filter.set(k, query[k]);
  const [config, categories, collections] = await Promise.all([
    read<Config>("store/config"),
    read<Group[]>("categories"),
    read<Group[]>("collections"),
  ]);
  if (
    (path === "gift/builder" && !config.modules.gifts) ||
    (path === "gift/finder" && !config.modules.finder) ||
    (path === "wishlist" && !config.modules.wishlist) ||
    (kind === "review" && !config.modules.reviews)
  )
    notFound();
  for (const name of ["page", "max_price"])
    if (filter.has(name) && !/^\d{1,8}$/.test(filter.get(name) || ""))
      filter.delete(name);
  if (filter.get("page") === "0") filter.delete("page");
  if (kind === "c" && slug !== "all") {
    if (categories.some((c) => c.slug === slug)) filter.set("category", slug);
    else if (collections.some((c) => c.slug === slug))
      filter.set("collection", slug);
    else notFound();
  }
  const [catalog, product, reviews, page, gifts, govs] = await Promise.all([
    ["c", "search", "gift"].includes(kind) || !kind
      ? read<Catalog>("products?" + filter)
      : kind === "p"
        ? read<Product[]>("products/" + slug + "/related").then((items) => ({
            items,
            count: items.length,
          }))
        : { items: [], count: 0 },
    kind === "p" ? detail<Product>("products/" + slug) : undefined,
    kind === "p" ? read<Review[]>("products/" + slug + "/reviews") : [],
    kind === "pages" ? detail<Props["page"]>("pages/" + slug) : undefined,
    ["cart", "gift", "checkout"].includes(kind)
      ? read<Props["gifts"]>("gift/options")
      : { boxes: [], cards: [] },
    ["cart", "checkout", "account"].includes(kind)
      ? read<Gov[]>("geo/governorates")
      : [],
  ]);
  const english =
    (await cookies()).get("lang")?.value === "en" && config.modules.english;
  const schema = product && {
    "@context": "https://schema.org",
    "@type": "Product",
    name: english ? product.en : product.name,
    image: new URL(product.image, site).href,
    offers: product.variants.map((v) => ({
      "@type": "Offer",
      priceCurrency: "EGP",
      price: v.price / 100,
      availability:
        "https://schema.org/" + (v.max_quantity ? "InStock" : "OutOfStock"),
    })),
  };
  return (
    <>
      {schema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <Store
        {...{
          config,
          categories,
          collections,
          catalog,
          product,
          reviews,
          page,
          gifts,
          govs,
          path,
          english,
          query,
        }}
      />
    </>
  );
}
