// Forward only allowed API paths, one session cookie and trusted headers.
import { NextRequest } from "next/server";
import { origin, secret } from "../../server";
async function proxy(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  if (!path.every((x) => /^[a-zA-Z0-9_-]+$/.test(x)))
    return new Response(null, { status: 404 });
  if (
    req.method !== "GET" &&
    req.headers.get("origin") !==
      (process.env.SITE_URL || "http://" + req.headers.get("host"))
  )
    return Response.json({ code: "FORBIDDEN" }, { status: 403 });
  const headers = new Headers({
    "X-Internal-Secret": secret,
    "X-Forwarded-Proto": "https",
    "X-Client-IP": process.env.SITE_URL
      ? req.headers.get("x-real-ip") || "proxy"
      : "local",
  });
  const cookie = req.cookies.get("sf_session");
  if (cookie) headers.set("cookie", "sf_session=" + cookie.value);
  for (const key of ["content-type", "idempotency-key"]) {
    const v = req.headers.get(key);
    if (v) headers.set(key, v);
  }
  const max = 6 * 1024 * 1024;
  if (Number(req.headers.get("content-length")) > max)
    return new Response(null, { status: 413 });
  const body = req.method === "GET" ? undefined : await req.arrayBuffer();
  if (body && body.byteLength > max) return new Response(null, { status: 413 });
  try {
    const res = await fetch(
      origin + "/api/v1/" + path.join("/") + req.nextUrl.search,
      {
        method: req.method,
        headers,
        body,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!res.headers.get("content-type")?.includes("application/json"))
      return Response.json({ code: "UNAVAILABLE" }, { status: 502 });
    const output = new Headers({
      "Content-Type": "application/json",
      "Cache-Control": "private, no-store",
    });
    for (const c of res.headers.getSetCookie())
      if (c.startsWith("sf_session=")) output.append("Set-Cookie", c);
    return new Response(res.body, { status: res.status, headers: output });
  } catch {
    return Response.json({ code: "UNAVAILABLE" }, { status: 503 });
  }
}
export {
  proxy as GET,
  proxy as POST,
  proxy as DELETE,
  proxy as PUT,
  proxy as PATCH,
};
