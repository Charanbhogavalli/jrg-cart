import { MetadataRoute } from "next";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = "https://jrgcart.com";

  // Default routes
  const routes = [
    { url: baseUrl, lastModified: new Date() },
    { url: `${baseUrl}/login`, lastModified: new Date() },
    { url: `${baseUrl}/register`, lastModified: new Date() },
  ];

  try {
    // Dynamic routes from Firestore active merchants
    const q = query(collection(db, "merchants"), where("status", "==", "active"));
    const querySnapshot = await getDocs(q);
    
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      const typePath = data.type === "restaurant" ? "restaurants" : "stores";
      routes.push({
        url: `${baseUrl}/${typePath}/${data.slug}`,
        lastModified: new Date(),
      });
    });
  } catch (err) {
    console.error("Error generating sitemap routes:", err);
  }

  return routes;
}
