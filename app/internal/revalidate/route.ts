// Authenticated cache refresh for public storefront paths.
import { revalidatePath } from "next/cache";
import { secret } from "../../server";
export async function POST(req: Request) {
  if (!secret || req.headers.get("X-Internal-Secret") !== secret)
    return new Response(null, { status: 403 });
  const { paths } = await req.json();
  if (
    !Array.isArray(paths) ||
    paths.length > 50 ||
    paths.some(
      (p) =>
        typeof p !== "string" || !/^\/(?:p\/|c\/|pages\/)?[a-z0-9-]*$/.test(p),
    )
  )
    return new Response(null, { status: 400 });
  paths.forEach((p) => revalidatePath(p));
  return Response.json({ ok: true });
}
