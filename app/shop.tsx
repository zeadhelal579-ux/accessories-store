// Client interactions and shared storefront state.
"use client";
import { createContext, useContext } from "react";
import type { Props, Named, Cart, Product, User } from "./types";
export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
  key?: string,
): Promise<T> {
  const headers = new Headers();
  if (key) headers.set("Idempotency-Key", key);
  if (data && !(data instanceof FormData))
    headers.set("Content-Type", "application/json");
  const response = await fetch("/api/" + path, {
    method,
    headers,
    body:
      data instanceof FormData ? data : data ? JSON.stringify(data) : undefined,
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.code || "ERROR");
  return result;
}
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
