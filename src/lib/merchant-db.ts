import { collection, query, where, getDocs, limit, doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export interface Merchant {
  id: string;
  name: string;
  slug: string;
  type: "restaurant" | "grocery";
  phone: string;
  address: string;
  rating: number;
  reviewsCount: number;
  image: string;
  bannerImage: string;
  cuisineTypes?: string[];
  categories?: string[];
  minOrder: number;
  deliveryTime: string;
  isOpen: boolean;
  status: "pending" | "active" | "suspended";
  createdAt: any;
}

export interface Product {
  id: string;
  merchantId: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  discountedPrice: number;
  image: string;
  isVeg?: boolean;
  category: string;
  inStock: boolean;
  inventoryCount: number;
  preparationTime: number;
  status: "active" | "inactive";
  createdAt: any;
}

export async function getMerchantBySlug(slug: string, type: "restaurant" | "grocery"): Promise<Merchant | null> {
  try {
    const q = query(
      collection(db, "merchants"),
      where("slug", "==", slug),
      where("type", "==", type),
      limit(1)
    );
    const snapshot = await getDocs(q);
    if (snapshot.empty) return null;
    const docSnap = snapshot.docs[0];
    return { id: docSnap.id, ...docSnap.data() } as Merchant;
  } catch (err) {
    console.error("Error getting merchant by slug:", err);
    return null;
  }
}

export async function getProductsByMerchantId(merchantId: string): Promise<Product[]> {
  try {
    const q = query(
      collection(db, "products"),
      where("merchantId", "==", merchantId),
      where("status", "==", "active")
    );
    const snapshot = await getDocs(q);
    const products: Product[] = [];
    snapshot.forEach((docSnap) => {
      products.push({ id: docSnap.id, ...docSnap.data() } as Product);
    });
    return products;
  } catch (err) {
    console.error("Error getting products by merchant:", err);
    return [];
  }
}
