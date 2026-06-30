"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useCart } from "@/context/CartContext";
import CustomerHeader from "@/components/shared/Header";
import CustomerBottomNav from "@/components/shared/BottomNav";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Star, Clock, Search, ShoppingBag, Plus, Minus, Info } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface Merchant {
  id: string;
  name: string;
  type: "restaurant" | "grocery";
  address: string;
  rating: number;
  reviewsCount: number;
  image: string;
  bannerImage: string;
  cuisineTypes?: string[];
  deliveryTime: string;
  isOpen: boolean;
}

interface Product {
  id: string;
  name: string;
  price: number;
  discountedPrice: number;
  description: string;
  image: string;
  isVeg?: boolean;
  category: string;
  inStock: boolean;
}

export default function RestaurantDetailClient({ merchant }: { merchant: Merchant }) {
  const { items, addToCart, updateQuantity, total } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [vegOnly, setVegOnly] = useState(false);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const q = query(
          collection(db, "products"),
          where("merchantId", "==", merchant.id),
          where("status", "==", "active")
        );
        const querySnapshot = await getDocs(q);
        const fetchedProducts: Product[] = [];
        querySnapshot.forEach((doc) => {
          fetchedProducts.push({ id: doc.id, ...doc.data() } as Product);
        });
        setProducts(fetchedProducts);
      } catch (err) {
        console.error("Error fetching products:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, [merchant.id]);

  // Extract unique categories
  const categories = ["all", ...Array.from(new Set(products.map((p) => p.category)))];

  const filteredProducts = products.filter((p) => {
    const matchesCategory = selectedCategory === "all" || p.category === selectedCategory;
    const matchesVeg = !vegOnly || p.isVeg === true;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesVeg && matchesSearch;
  });

  const getProductQuantity = (productId: string) => {
    const item = items.find((i) => i.id === productId);
    return item ? item.quantity : 0;
  };

  const handleAddToCart = (product: Product) => {
    addToCart(
      {
        id: product.id,
        name: product.name,
        price: product.discountedPrice || product.price,
        image: product.image,
        isVeg: product.isVeg,
      },
      {
        id: merchant.id,
        name: merchant.name,
        type: merchant.type,
        address: merchant.address,
      }
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-surface pb-24">
      <CustomerHeader />

      {/* Banner */}
      <div className="relative h-64 sm:h-80 w-full bg-slate-900">
        <img
          src={merchant.bannerImage}
          alt={merchant.name}
          className="object-cover w-full h-full opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/35 to-transparent flex flex-col justify-end p-6 sm:p-8">
          <div className="max-w-7xl w-full mx-auto text-white">
            <h1 className="font-heading text-2xl sm:text-4xl font-extrabold">{merchant.name}</h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 sm:mt-2">
              {merchant.cuisineTypes?.join(", ")}
            </p>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 mt-4 text-xs sm:text-sm font-semibold">
              {merchant.rating > 0 && (
                <div className="flex items-center gap-1 bg-green-600 px-2.5 py-1 rounded-lg">
                  <Star className="h-4 w-4 fill-white" />
                  <span>{merchant.rating.toFixed(1)} ({merchant.reviewsCount} reviews)</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 text-slate-200">
                <Clock className="h-4 w-4" />
                <span>{merchant.deliveryTime} delivery time</span>
              </div>
              <div className="flex items-center gap-1 text-slate-200">
                <Info className="h-4 w-4" />
                <span>{merchant.address}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Menu Content */}
      <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          
          {/* Sidebar Menu Categories */}
          <aside className="w-full lg:w-64 flex-shrink-0">
            <div className="bg-white border border-border p-4 rounded-xl shadow-sm space-y-2 sticky top-20">
              <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text mb-2 px-2">
                Categories
              </h3>
              <div className="flex flex-wrap lg:flex-col gap-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`text-left px-3 py-2 rounded-lg text-xs sm:text-sm font-bold w-full capitalize transition-colors cursor-pointer ${
                      selectedCategory === cat
                        ? "bg-primary text-white"
                        : "text-secondary-text hover:bg-slate-50 hover:text-foreground"
                    }`}
                  >
                    {cat === "all" ? "All Items" : cat}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Menu Items */}
          <div className="flex-grow">
            {/* Toolbar */}
            <div className="bg-white border border-border p-4 rounded-xl shadow-sm mb-6 flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="relative w-full sm:max-w-xs flex items-center border border-border rounded-lg px-3 py-1">
                <Search className="h-4 w-4 text-secondary-text flex-shrink-0" />
                <input
                  type="text"
                  placeholder="Search in menu..."
                  className="w-full text-xs py-1.5 pl-2 focus:outline-none text-foreground font-semibold"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Veg Only Switch */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-secondary-text">Veg Only</span>
                <button
                  onClick={() => setVegOnly(!vegOnly)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
                    vegOnly ? "bg-green-600" : "bg-slate-200"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      vegOnly ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>

            {loading ? (
              // Loading state
              <div className="space-y-4">
                {[1, 2].map((n) => (
                  <div key={n} className="bg-white h-28 border border-border rounded-xl animate-pulse"></div>
                ))}
              </div>
            ) : filteredProducts.length === 0 ? (
              // Empty state
              <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm">
                <ShoppingBag className="h-12 w-12 text-muted-foreground/60 mx-auto mb-4" />
                <h4 className="font-heading text-lg font-bold text-foreground">No menu items found</h4>
                <p className="text-xs text-secondary-text mt-1 max-w-xs mx-auto">
                  Try adjusting your search query or filters.
                </p>
              </div>
            ) : (
              // Products List
              <div className="space-y-4">
                {filteredProducts.map((product) => {
                  const qty = getProductQuantity(product.id);
                  return (
                    <Card key={product.id} className="overflow-hidden">
                      <CardContent className="p-4 flex gap-4 items-center">
                        <div className="relative h-20 w-20 sm:h-24 sm:w-24 bg-slate-100 rounded-lg overflow-hidden flex-shrink-0">
                          <img
                            src={product.image}
                            alt={product.name}
                            className="object-cover w-full h-full"
                          />
                          {!product.inStock && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                              <span className="text-[10px] text-white font-extrabold uppercase bg-red-600 px-1 py-0.5 rounded">
                                Out
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex-grow">
                          <div className="flex items-center gap-2">
                            {product.isVeg !== undefined && (
                              <span
                                className={`h-4 w-4 border flex items-center justify-center rounded-sm text-[8px] font-bold ${
                                  product.isVeg
                                    ? "border-green-600 text-green-600"
                                    : "border-red-600 text-red-600"
                                }`}
                                title={product.isVeg ? "Vegetarian" : "Non-Vegetarian"}
                              >
                                {product.isVeg ? "●" : "▲"}
                              </span>
                            )}
                            <h4 className="font-heading text-sm sm:text-base font-bold text-foreground">
                              {product.name}
                            </h4>
                          </div>
                          <p className="text-xs text-secondary-text line-clamp-2 mt-1">
                            {product.description}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-sm font-extrabold text-foreground font-sans">
                              {formatCurrency(product.discountedPrice || product.price)}
                            </span>
                            {product.discountedPrice > 0 && (
                              <span className="text-xs text-secondary-text line-through font-sans">
                                {formatCurrency(product.price)}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Add to Cart Actions */}
                        <div className="flex-shrink-0">
                          {qty > 0 ? (
                            <div className="flex items-center border border-primary bg-primary/5 rounded-lg overflow-hidden h-9">
                              <button
                                onClick={() => updateQuantity(product.id, qty - 1)}
                                className="px-2.5 hover:bg-primary/10 transition-colors h-full flex items-center cursor-pointer text-primary"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="px-2 text-xs font-bold text-primary font-sans">
                                {qty}
                              </span>
                              <button
                                onClick={() => updateQuantity(product.id, qty + 1)}
                                className="px-2.5 hover:bg-primary/10 transition-colors h-full flex items-center cursor-pointer text-primary"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <Button
                              size="sm"
                              className="h-9 px-4 font-bold border-primary text-primary bg-transparent hover:bg-primary/10 border"
                              disabled={!product.inStock || !merchant.isOpen}
                              onClick={() => handleAddToCart(product)}
                            >
                              Add
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Floating Cart Panel (Visible if items in cart) */}
      {items.length > 0 && items[0].price && (
        <div className="fixed bottom-16 sm:bottom-4 left-4 right-4 z-40 bg-primary text-white rounded-xl shadow-lg border border-primary/20 p-4 max-w-xl mx-auto flex justify-between items-center animate-bounce-short">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-white/80">
              {items.length} Item{items.length > 1 ? "s" : ""} Added
            </p>
            <p className="text-sm font-extrabold mt-0.5 font-sans">
              Subtotal: {formatCurrency(total)} (excluding taxes)
            </p>
          </div>
          <Link href="/cart">
            <Button className="bg-white text-primary hover:bg-slate-100 font-bold border-0 shadow-sm" size="sm">
              View Cart <ShoppingBag className="h-4 w-4 ml-1.5" />
            </Button>
          </Link>
        </div>
      )}

      <CustomerBottomNav />
    </div>
  );
}
