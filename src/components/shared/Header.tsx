"use client";

import React, { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { Button } from "@/components/ui/Button";
import { ShoppingCart, MapPin, User, LogOut, Search, Clock, History } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

const localAreas = [
  "Bypass Road",
  "College Road",
  "Eluru Road",
  "Aswaraopeta Road",
  "Srinivasapuram",
  "T.G.D. Road",
  "Market Area",
  "RTC Bus Stand Area",
];

function HeaderContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, logout } = useAuth();
  const { items } = useCart();

  const [location, setLocation] = useState("Jangareddygudem (Main)");
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [searchVal, setSearchVal] = useState("");

  useEffect(() => {
    const savedLocation = localStorage.getItem("jrg_cart_location");
    if (savedLocation) {
      setLocation(savedLocation);
    }
    
    const searchParam = searchParams.get("search");
    if (searchParam) {
      setSearchVal(searchParam);
    }
  }, [searchParams]);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const handleLocationSelect = (area: string) => {
    localStorage.setItem("jrg_cart_location", area);
    setLocation(area);
    setShowLocationModal(false);
    window.location.reload();
  };

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setSearchVal(val);
    router.push(`/?search=${encodeURIComponent(val)}`);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-border shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          
          {/* Logo and Location Selector */}
          <div className="flex items-center gap-4 sm:gap-6 flex-shrink-0">
            <Link href="/" className="flex items-center gap-1.5 text-primary font-heading font-black text-lg sm:text-xl">
              <ShoppingCart className="h-5 w-5" />
              <span>JRG Cart</span>
            </Link>

            <button
              onClick={() => setShowLocationModal(true)}
              className="flex items-center gap-1 text-xs text-secondary-text hover:text-primary transition-colors font-bold cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5 text-secondary flex-shrink-0" />
              <span className="truncate max-w-[120px]">{location}</span>
              <span className="text-[10px] text-primary/80">▼</span>
            </button>
          </div>

          {/* Search bar inside header */}
          <div className="flex-grow max-w-md relative flex items-center border border-border bg-slate-50 dark:bg-slate-800 rounded-lg px-3 py-1.5">
            <Search className="h-4 w-4 text-secondary-text flex-shrink-0" />
            <input
              type="text"
              placeholder="Search food, store or items..."
              className="w-full text-xs pl-2 bg-transparent focus:outline-none text-foreground font-semibold"
              value={searchVal}
              onChange={handleSearchChange}
            />
          </div>

          {/* Cart & Profile Actions */}
          <div className="flex items-center gap-3 flex-shrink-0">
            <Link href="/orders" className="text-secondary-text hover:text-foreground p-1.5 rounded-lg transition-colors hidden sm:block" title="Order History">
              <History className="h-4.5 w-4.5" />
            </Link>

            {/* Cart */}
            <Link href="/cart">
              <Button size="sm" className="relative gap-1.5 h-9 px-3">
                <ShoppingCart className="h-4 w-4" />
                {totalItems > 0 && (
                  <span className="bg-white text-primary text-[10px] font-extrabold h-5 px-1.5 rounded-full flex items-center justify-center min-w-5">
                    {totalItems}
                  </span>
                )}
              </Button>
            </Link>

            {/* User Profile */}
            {user ? (
              <div className="flex items-center gap-1.5">
                <Link href="/profile">
                  <Button variant="ghost" size="icon" className="rounded-full h-9 w-9 bg-slate-100 dark:bg-slate-800">
                    <User className="h-4 w-4" />
                  </Button>
                </Link>
                <Button variant="ghost" size="icon" onClick={handleLogout} className="rounded-full h-9 w-9 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20">
                  <LogOut className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <Link href="/login">
                <Button variant="outline" size="sm" className="h-9 font-bold">
                  Login
                </Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Local Areas selector Modal */}
      {showLocationModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-card border border-border p-6 rounded-xl shadow-lg max-w-sm w-full">
            <h3 className="font-heading font-black text-sm uppercase tracking-wide text-foreground mb-4">
              Select delivery location
            </h3>
            
            <div className="grid grid-cols-1 gap-2 max-h-60 overflow-y-auto">
              {localAreas.map((area) => (
                <button
                  key={area}
                  onClick={() => handleLocationSelect(area)}
                  className={`text-left px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                    location === area
                      ? "bg-primary/5 border-primary text-primary"
                      : "bg-white border-border text-secondary-text hover:bg-slate-50 hover:text-foreground"
                  }`}
                >
                  {area}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              className="w-full mt-6"
              onClick={() => setShowLocationModal(false)}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

export default function CustomerHeader() {
  return (
    <Suspense fallback={
      <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-border shadow-xs h-16 flex items-center">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex items-center justify-between gap-4">
          <div className="h-5 w-24 bg-slate-100 dark:bg-slate-800 rounded animate-pulse"></div>
          <div className="h-9 w-64 bg-slate-100 dark:bg-slate-800 rounded animate-pulse flex-grow max-w-md"></div>
          <div className="h-9 w-20 bg-slate-100 dark:bg-slate-800 rounded animate-pulse"></div>
        </div>
      </header>
    }>
      <HeaderContent />
    </Suspense>
  );
}
