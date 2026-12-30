import type { MetadataRoute } from "next";

/** Only the landing page and the way in are for search engines. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/$", disallow: ["/api/", "/library", "/search", "/documents/", "/admin", "/account", "/welcome", "/join/", "/confirm", "/reset-password"] } };
}
