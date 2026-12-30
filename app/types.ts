// Store API contracts, monetary values are integer piasters.
export type Named = { id: number; name: string; en: string };
export type Group = Named & { slug: string; ends?: string };
export type Config = {
  hero: string;
  headline: string;
  headline_en: string;
  subtitle: string;
  subtitle_en: string;
  analytics: Record<string, string>;
  name: string;
  accent: string;
  modules: Record<string, boolean>;
  payment_methods: string[];
  free_shipping: number;
  instapay_handle: string;
  whatsapp: string;
  pages: Group[];
};
export type Product = Named & {
  slug: string;
  category: string;
  collection: string;
  description: string;
  description_en: string;
  gallery: string[];
  material: string;
  image: string;
  featured: boolean;
  variants: {
    id: number;
    size: string;
    color: string;
    price: number;
    max_quantity: number;
  }[];
};
export type Catalog = { items: Product[]; count: number };
export type Review = { rating: number; text: string; photo: string };
export type Line = Named & {
  product_id: number;
  quantity: number;
  price: number;
  slug: string;
  size: string;
  image: string;
};
export type Cart = {
  items: Line[];
  coupon: string;
  coupon_valid: boolean;
  message: string;
  gift_id: number | null;
  card_id: number | null;
  unavailable: boolean;
  totals: {
    subtotal: number;
    shipping: number;
    discount: number;
    wrapping: number;
    total: number;
  };
};
export type Order = {
  number: string;
  items: Line[];
  total: number;
  status: string;
  method: string;
  paid: boolean;
  submitted: boolean;
  tracking: string;
  timeline: { status: string; time: string }[];
  review_token?: string;
  returned: boolean;
};
export type Gov = Named & { fee: number; days: number; areas: Named[] };
export type Gift = Named & { capacity: number; price: number };
export type Address = {
  id: number;
  data: {
    street: string;
    landmark: string;
    area_id: number;
    governorate_id: number;
    governorate: string;
  };
};
export type User = { phone?: string; name?: string; marketing?: boolean };
export type Props = {
  config: Config;
  categories: Group[];
  collections: Group[];
  catalog: Catalog;
  product?: Product;
  reviews: Review[];
  page?: Group & { body: string; body_en: string };
  path: string;
  english: boolean;
  query: Record<string, string>;
  gifts: { boxes: Gift[]; cards: Gift[] };
  govs: Gov[];
};
