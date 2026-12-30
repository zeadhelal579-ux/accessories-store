// Server-only transport credentials.
import "server-only";
export const origin = process.env.API_ORIGIN || "http://127.0.0.1:8100";
export const secret =
  process.env.INTERNAL_SECRET || (!process.env.API_ORIGIN ? "local-only" : "");
export const site = process.env.SITE_URL || "http://localhost:3000";
export async function read<T>(path: string): Promise<T> {
  const response = await fetch(origin + "/api/v1/" + path, {
    headers: { "X-Internal-Secret": secret, "X-Forwarded-Proto": "https" },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Store API " + response.status);
  return response.json();
}
