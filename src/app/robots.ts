import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = "https://jrgcart.com";
  
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/login", "/register", "/restaurants/", "/stores/"],
      disallow: [
        "/merchant/",
        "/admin/",
        "/delivery/",
        "/cart",
        "/checkout",
        "/orders/",
        "/profile/",
      ],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
