// Local fonts avoid third-party requests on mobile.
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/500.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "./store.css";
import { cookies } from "next/headers";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const en = (await cookies()).get("lang")?.value === "en";
  return (
    <html lang={en ? "en" : "ar"} dir={en ? "ltr" : "rtl"}>
      <body>{children}</body>
    </html>
  );
}
