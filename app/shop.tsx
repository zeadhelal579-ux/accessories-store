// Client interactions and shared storefront state.
"use client";
import { createContext, useContext } from "react";
import type { Props, Named, Cart, Product, User } from "./types";
import { demoApi } from "./demo-session";
export const api = demoApi;
export type Shop = Props & {
  t: (ar: string, en: string) => string;
  label: (item: Pick<Named, "name" | "en">) => string;
  money: (n: number) => string;
  cart?: Cart;
  setCart: (c: Cart) => void;
  user?: User;
  wishes: Product[];
  toggle: (p: Product) => void;
  add: (id: number, quantity?: number) => void;
  run: (fn: () => Promise<void>) => void;
  busy: boolean;
  notify: (s: string) => void;
};
export const Context = createContext<Shop | null>(null);
export function useShop() {
  const shop = useContext(Context);
  if (!shop) throw Error("Missing store");
  return shop;
}
export function fields(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form).entries());
}
export function go(path: string) {
  window.location.assign(path);
}
