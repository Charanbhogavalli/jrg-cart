import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMerchantBySlug } from "@/lib/merchant-db";
import StoreDetailClient from "./StoreDetailClient";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const merchant = await getMerchantBySlug(slug, "grocery");
  
  if (!merchant) {
    return {
      title: "Store Not Found | JRG Cart",
      description: "The requested store could not be found on JRG Cart.",
    };
  }

  const cleanDescription = `Buy fresh vegetables, fruits, dairy products, and daily essentials from ${merchant.name} in Jangareddygudem. Quick doorstep delivery, direct merchant rates, and online payment options.`;

  return {
    title: `${merchant.name} — Fresh Grocery Delivery`,
    description: cleanDescription,
    alternates: {
      canonical: `/stores/${slug}`,
    },
    openGraph: {
      title: `${merchant.name} — Buy Groceries Online | JRG Cart`,
      description: cleanDescription,
      url: `https://jrgcart.com/stores/${slug}`,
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

export default async function StorePage({ params }: PageProps) {
  const { slug } = await params;
  const merchant = await getMerchantBySlug(slug, "grocery");

  if (!merchant) {
    notFound();
  }

  const plainMerchant = JSON.parse(JSON.stringify(merchant));
  return <StoreDetailClient merchant={plainMerchant} />;
}
