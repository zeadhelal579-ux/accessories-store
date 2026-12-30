import "server-only";
import { readDemo } from "./demo-catalog";

export const site = process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : "http://localhost:3000";
export async function read<T>(path: string): Promise<T> {
  return readDemo(path) as T;
}
