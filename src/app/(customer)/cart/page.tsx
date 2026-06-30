"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import CustomerHeader from "@/components/shared/Header";
import CustomerBottomNav from "@/components/shared/BottomNav";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Plus, Minus, Trash2, ArrowRight, ShoppingBag, Truck } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();
  const { items, merchant, updateQuantity, removeFromCart, clearCart, subtotal, deliveryFee, tax, total } = useCart();

  const handleCheckoutRedirect = () => {
    if (!user) {
      router.push("/login?redirect=/checkout");
    } else {
      router.push("/checkout");
    }
  };

  const freeDeliveryThreshold = 500;
  const remainingForFreeDelivery = freeDeliveryThreshold - subtotal;
  const freeDeliveryProgress = Math.min((subtotal / freeDeliveryThreshold) * 100, 100);

  return (
    <div className="flex flex-col min-h-screen bg-surface pb-24 sm:pb-0">
      <CustomerHeader />

      <main className="flex-grow max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground mb-6">
          Your Shopping Cart
        </h1>

        {items.length === 0 ? (
          // Empty Cart State
          <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm max-w-md mx-auto mt-12">
            <ShoppingBag className="h-16 w-16 text-muted-foreground/60 mx-auto mb-4" />
            <h3 className="font-heading text-lg font-bold text-foreground">Your cart is empty</h3>
            <p className="text-xs text-secondary-text mt-2 max-w-xs mx-auto">
              Add delicious food from local messes or groceries from nearby marts to satisfy your needs!
            </p>
            <Link href="/">
              <Button className="mt-6" size="sm">
                Shop Now
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Items Column */}
            <div className="lg:col-span-2 space-y-4">
              {merchant && (
                <div className="bg-white border border-border p-4 rounded-xl shadow-sm flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-secondary-text">Ordering From</span>
                    <h3 className="font-heading font-bold text-foreground text-sm sm:text-base">{merchant.name}</h3>
                    <p className="text-[10px] text-secondary-text font-medium mt-0.5">{merchant.address}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-500 hover:text-red-600 hover:bg-red-50 text-xs font-bold"
                    onClick={clearCart}
                  >
                    Clear All
                  </Button>
                </div>
              )}

              {/* Items Card List */}
              <div className="space-y-3">
                {items.map((item) => (
                  <Card key={item.id} className="overflow-hidden">
                    <CardContent className="p-4 flex gap-4 items-center">
                      <div className="h-16 w-16 bg-slate-100 rounded-lg overflow-hidden flex-shrink-0">
                        {item.image && (
                          <img
                            src={item.image}
                            alt={item.name}
                            className="object-cover w-full h-full"
                          />
                        )}
                      </div>

                      <div className="flex-grow">
                        <div className="flex items-center gap-1.5">
                          {item.isVeg !== undefined && (
                            <span
                              className={`h-3 w-3 border flex items-center justify-center rounded-sm text-[6px] font-extrabold ${
                                item.isVeg ? "border-green-600 text-green-600" : "border-red-600 text-red-600"
                              }`}
                            >
                              {item.isVeg ? "●" : "▲"}
                            </span>
                          )}
                          <h4 className="font-heading text-sm font-bold text-foreground line-clamp-1">
                            {item.name}
                          </h4>
                        </div>
                        <p className="text-xs font-extrabold text-primary font-sans mt-1">
                          {formatCurrency(item.price)}
                        </p>
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center border border-border rounded-lg overflow-hidden h-9 bg-surface">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="px-2 hover:bg-slate-100 transition-colors h-full flex items-center cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2 text-xs font-bold font-sans">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="px-2 hover:bg-slate-100 transition-colors h-full flex items-center cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Trash Button */}
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="text-secondary-text hover:text-red-500 p-2 cursor-pointer transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* Bill Summary Column */}
            <div className="space-y-6">
              
              {/* Delivery Promotion */}
              {remainingForFreeDelivery > 0 && (
                <div className="bg-white border border-border p-4 rounded-xl shadow-sm space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-primary">
                    <Truck className="h-4 w-4" />
                    <span>Free delivery on orders above {formatCurrency(freeDeliveryThreshold)}</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-primary h-full transition-all duration-300"
                      style={{ width: `${freeDeliveryProgress}%` }}
                    ></div>
                  </div>
                  <p className="text-[10px] text-secondary-text font-semibold">
                    Add <span className="text-primary font-bold">{formatCurrency(remainingForFreeDelivery)}</span> more to save ₹30 on delivery!
                  </p>
                </div>
              )}

              {/* Bill Details */}
              <Card>
                <CardContent className="p-6 space-y-4">
                  <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text pb-2 border-b border-border">
                    Bill Details
                  </h3>

                  <div className="space-y-2 text-xs font-semibold text-secondary-text">
                    <div className="flex justify-between">
                      <span>Item Subtotal</span>
                      <span className="font-sans text-foreground">{formatCurrency(subtotal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Delivery Fee</span>
                      <span className="font-sans text-foreground">
                        {deliveryFee === 0 ? (
                          <span className="text-primary font-bold uppercase tracking-wider">Free</span>
                        ) : (
                          formatCurrency(deliveryFee)
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Taxes & GST</span>
                      <span className="font-sans text-foreground">{formatCurrency(tax)}</span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-4 border-t border-border font-heading font-extrabold text-base text-foreground">
                    <span>Grand Total</span>
                    <span className="font-sans text-primary">{formatCurrency(total)}</span>
                  </div>

                  <Button
                    onClick={handleCheckoutRedirect}
                    className="w-full mt-4 flex items-center justify-center gap-2"
                  >
                    <span>Proceed to Checkout</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>

      <CustomerBottomNav />
    </div>
  );
}
