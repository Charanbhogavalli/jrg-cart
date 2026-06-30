import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMerchantBySlug } from "@/lib/merchant-db";
import RestaurantDetailClient from "./RestaurantDetailClient";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const merchant = await getMerchantBySlug(slug, "restaurant");
  
  if (!merchant) {
    return {
      title: "Restaurant Not Found | JRG Cart",
      description: "The requested restaurant could not be found on JRG Cart.",
    };
  }

  const cleanDescription = `Order fresh food online from ${merchant.name} in Jangareddygudem. Quick delivery in ${merchant.deliveryTime}. Real reviews, live menu, and secure checkout.`;

  return {
    title: `${merchant.name} — Online Food Delivery`,
    description: cleanDescription,
    alternates: {
      canonical: `/restaurants/${slug}`,
    },
    openGraph: {
      title: `${merchant.name} — Order Online | JRG Cart`,
      description: cleanDescription,
      url: `https://jrgcart.com/restaurants/${slug}`,
      images: [
        {
          url: merchant.bannerImage || merchant.image,
          width: 800,
          height: 600,
          alt: merchant.name,
        },
      ],
    },
  };
}

export default async function RestaurantPage({ params }: PageProps) {
  const { slug } = await params;
  const merchant = await getMerchantBySlug(slug, "restaurant");

  if (!merchant) {
    notFound();
  }

  // Render interactive client component, pass pre-fetched merchant
  const plainMerchant = JSON.parse(JSON.stringify(merchant));
  return <RestaurantDetailClient merchant={plainMerchant} />;
}
