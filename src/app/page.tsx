"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import CustomerHeader from "@/components/shared/Header";
import CustomerBottomNav from "@/components/shared/BottomNav";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Star, Clock, Utensils, Store, Search, ChevronRight, Truck, Handshake } from "lucide-react";

interface Merchant {
  id: string;
  name: string;
  slug: string;
  type: "restaurant" | "grocery";
  phone: string;
  address: string;
  rating: number;
  reviewsCount: number;
  image: string;
  cuisineTypes?: string[];
  categories?: string[];
  deliveryTime: string;
  isOpen: boolean;
}

const categories = [
  { name: "Food & Eats", slug: "restaurant", icon: Utensils, color: "bg-green-500/10 text-green-600 border-green-500/20" },
  { name: "Daily Groceries", slug: "grocery", icon: Store, color: "bg-orange-500/10 text-orange-600 border-orange-500/20" },
];

function HomepageContent() {
  const searchParams = useSearchParams();
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<"all" | "restaurant" | "grocery">("all");

  const searchQuery = searchParams.get("search") || "";

  useEffect(() => {
    const fetchMerchants = async () => {
      try {
        const q = query(collection(db, "merchants"), where("status", "==", "active"));
        const querySnapshot = await getDocs(q);
        const fetchedMerchants: Merchant[] = [];
        
        querySnapshot.forEach((docSnap) => {
          fetchedMerchants.push({ id: docSnap.id, ...docSnap.data() } as Merchant);
        });

        // Sort by open status and rating
        fetchedMerchants.sort((a, b) => {
          if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
          return b.rating - a.rating;
        });

        setMerchants(fetchedMerchants);
      } catch (err) {
        console.error("Error fetching merchants:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchMerchants();
  }, []);

  const filteredMerchants = merchants.filter((m) => {
    const matchesType = filterType === "all" || m.type === filterType;
    const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      (m.cuisineTypes && m.cuisineTypes.some(c => c.toLowerCase().includes(searchQuery.toLowerCase()))) ||
      (m.categories && m.categories.some(c => c.toLowerCase().includes(searchQuery.toLowerCase())));
    return matchesType && matchesSearch;
  });

  return (
    <div className="flex flex-col min-h-screen bg-surface pb-20 sm:pb-0">
      <CustomerHeader />

      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Banner Section */}
        <div className="relative bg-primary text-white rounded-xl overflow-hidden shadow-sm p-8 mb-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center md:text-left">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold">Welcome to JRG Cart!</h2>
            <p className="text-white/80 text-sm font-medium">
              Supporting local merchants, food joints and grocery stores in Jangareddygudem.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setFilterType("restaurant")}
              className="bg-secondary text-secondary-foreground hover:bg-secondary/95 px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              Order Food
            </button>
            <button
              onClick={() => setFilterType("grocery")}
              className="bg-white text-primary hover:bg-slate-100 px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              Shop Groceries
            </button>
          </div>
        </div>

        {/* Categories / Tabs Row */}
        <section className="mb-8">
          <h3 className="font-heading text-lg font-bold text-foreground mb-4">What would you like to buy?</h3>
          <div className="grid grid-cols-2 gap-4">
            {categories.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.slug}
                  onClick={() => setFilterType(cat.slug as any)}
                  className={`flex items-center justify-between p-4 border rounded-xl shadow-sm text-left transition-all cursor-pointer ${
                    filterType === cat.slug
                      ? "border-primary bg-primary/5 text-primary scale-[1.01]"
                      : "bg-white border-border text-foreground hover:border-primary/50"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-lg ${cat.color} border border-border`}>
                      <Icon className="h-6 w-6" />
                    </div>
                    <div>
                      <span className="block font-heading font-bold text-sm sm:text-base">{cat.name}</span>
                      <span className="text-[10px] text-secondary-text font-semibold uppercase tracking-wider">Explore All</span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 text-secondary-text" />
                </button>
              );
            })}
          </div>
        </section>

        {/* Merchants List Section */}
        <section className="mb-16">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-heading text-xl font-bold text-foreground capitalize">
              {searchQuery ? `Search Results for "${searchQuery}"` : filterType === "all" ? "All Outlets" : filterType === "restaurant" ? "Featured Restaurants" : "Grocery & Essentials Stores"}
            </h3>
            <span className="text-xs font-bold text-secondary-text uppercase tracking-wider">
              {filteredMerchants.length} Outlets Near You
            </span>
          </div>

          {loading ? (
            // Skeleton Loader
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white border border-border rounded-xl p-4 space-y-4 animate-pulse">
                  <div className="h-40 bg-slate-200 rounded-lg w-full"></div>
                  <div className="space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-2/3"></div>
                    <div className="h-3 bg-slate-200 rounded w-1/2"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredMerchants.length === 0 ? (
            // Elegant Empty State
            <div className="bg-white border border-border rounded-xl p-12 text-center max-w-lg mx-auto shadow-sm">
              <Store className="h-16 w-16 text-muted-foreground/60 mx-auto mb-4" />
              <h4 className="font-heading text-lg font-bold text-foreground">No active merchants found</h4>
              <p className="text-sm text-secondary-text mt-2 max-w-xs mx-auto">
                We couldn't find any active outlets matching your search query. Try another search or category.
              </p>
            </div>
          ) : (
            // Grid of Merchants
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMerchants.map((merchant) => (
                <Link
                  key={merchant.id}
                  href={`/${merchant.type}s/${merchant.slug}`}
                  className="group"
                >
                  <Card className="overflow-hidden hover:scale-[1.01] transition-transform duration-200">
                    <div className="relative h-48 w-full bg-slate-100">
                      <img
                        src={merchant.image}
                        alt={merchant.name}
                        className="object-cover w-full h-full group-hover:opacity-95 transition-opacity"
                      />
                      {!merchant.isOpen && (
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center">
                          <span className="text-white font-bold text-sm tracking-widest uppercase bg-red-600/80 px-4 py-1.5 rounded-lg border border-red-500">
                            Closed
                          </span>
                        </div>
                      )}
                      <div className="absolute top-3 left-3">
                        <Badge variant={merchant.type === "restaurant" ? "default" : "secondary"} className="capitalize">
                          {merchant.type === "restaurant" ? "Eats" : "Grocery"}
                        </Badge>
                      </div>
                    </div>
                    <CardContent className="p-5">
                      <div className="flex justify-between items-start gap-2">
                        <h4 className="font-heading text-base font-bold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                          {merchant.name}
                        </h4>
                        {merchant.rating > 0 && (
                          <div className="flex items-center gap-1 bg-green-50 text-green-700 dark:bg-green-950/20 dark:text-green-400 px-2 py-0.5 rounded-md text-xs font-bold flex-shrink-0">
                            <Star className="h-3 w-3 fill-green-700 dark:fill-green-400" />
                            <span>{merchant.rating.toFixed(1)}</span>
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-secondary-text mt-1.5 truncate">
                        {merchant.type === "restaurant"
                          ? merchant.cuisineTypes?.join(", ")
                          : merchant.address}
                      </p>

                      <div className="flex items-center gap-4 mt-4 pt-3 border-t border-border text-xs font-semibold text-secondary-text">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{merchant.deliveryTime}</span>
                        </div>
                        {merchant.type === "restaurant" && (
                          <div className="flex items-center gap-1">
                            <Utensils className="h-3.5 w-3.5" />
                            <span>Pure Veg Option Available</span>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Dedicated "Become a Partner" Section */}
        <section className="bg-slate-900 text-white rounded-2xl p-8 sm:p-12 mb-8 shadow-md">
          <div className="max-w-3xl mx-auto text-center mb-10">
            <span className="bg-primary/20 text-primary text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              Grow with JRG Cart
            </span>
            <h2 className="font-heading text-2xl sm:text-4xl font-extrabold mt-3">
              Partner with JRG Cart
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
              Empower your local business or find flexible work delivery opportunities inside Jangareddygudem today.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Restaurant Partner */}
            <Link href="/onboard/restaurant" className="block cursor-pointer">
              <Card className="bg-slate-800 border-slate-700 hover:border-primary text-white shadow-lg overflow-hidden group transition-all duration-300 h-full">
                <CardContent className="p-6 flex flex-col justify-between h-full space-y-6">
                  <div>
                    <div className="h-10 w-10 rounded-lg bg-green-500/10 text-green-500 border border-green-500/20 flex items-center justify-center mb-4">
                      <Utensils className="h-5 w-5" />
                    </div>
                    <h3 className="font-heading text-base font-bold group-hover:text-primary transition-colors">
                      Restaurant Partner
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                      List your food outlet or local mess. Increase your sales with rapid deliveries to home hungry clients.
                    </p>
                  </div>
                  <Button size="sm" className="w-full text-xs font-bold pointer-events-none">
                    Register Kitchen
                  </Button>
                </CardContent>
              </Card>
            </Link>

            {/* Card 2: Grocery Partner */}
            <Link href="/onboard/grocery" className="block cursor-pointer">
              <Card className="bg-slate-800 border-slate-700 hover:border-secondary text-white shadow-lg overflow-hidden group transition-all duration-300 h-full">
                <CardContent className="p-6 flex flex-col justify-between h-full space-y-6">
                  <div>
                    <div className="h-10 w-10 rounded-lg bg-orange-500/10 text-orange-500 border border-orange-500/20 flex items-center justify-center mb-4">
                      <Store className="h-5 w-5" />
                    </div>
                    <h3 className="font-heading text-base font-bold group-hover:text-secondary transition-colors">
                      Grocery Partner
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                      Onboard your grocery mart, supermarket or organic fruit stand. Go online and reach more local customers.
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" className="w-full text-xs font-bold pointer-events-none">
                    Register Store
                  </Button>
                </CardContent>
              </Card>
            </Link>

            {/* Card 3: Delivery Partner */}
            <Link href="/onboard/delivery" className="block cursor-pointer">
              <Card className="bg-slate-800 border-slate-700 hover:border-blue-400 text-white shadow-lg overflow-hidden group transition-all duration-300 h-full">
                <CardContent className="p-6 flex flex-col justify-between h-full space-y-6">
                  <div>
                    <div className="h-10 w-10 rounded-lg bg-blue-500/10 text-blue-500 border border-blue-500/20 flex items-center justify-center mb-4">
                      <Truck className="h-5 w-5" />
                    </div>
                    <h3 className="font-heading text-base font-bold group-hover:text-blue-400 transition-colors">
                      Delivery Partner
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                      Apply to join our rider fleet. Earn payouts per order delivery with flexible scheduling and instant payouts.
                    </p>
                  </div>
                  <Button size="sm" variant="outline" className="w-full text-xs font-bold text-white border-slate-600 hover:bg-slate-700 pointer-events-none">
                    Apply to Ride
                  </Button>
                </CardContent>
              </Card>
            </Link>
          </div>
        </section>
      </main>

      {/* Footer with Admin Login */}
      <footer className="bg-white dark:bg-slate-900 border-t border-border py-8 text-center text-xs text-secondary-text space-y-3">
        <p>© 2026 JRG Cart. Jangareddygudem, Andhra Pradesh. All rights reserved.</p>
        <div className="flex justify-center gap-4">
          <Link href="/login" className="hover:text-primary font-bold">
            Partner Sign In
          </Link>
          <span className="text-slate-300">|</span>
          <Link href="/admin" className="hover:text-primary font-bold">
            Admin Portal Access
          </Link>
        </div>
      </footer>

      <CustomerBottomNav />
    </div>
  );
}

export default function CustomerHomePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
      </div>
    }>
      <HomepageContent />
    </Suspense>
  );
}
