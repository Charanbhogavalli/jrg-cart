"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import CustomerHeader from "@/components/shared/Header";
import CustomerBottomNav from "@/components/shared/BottomNav";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatCurrency, formatDate, getStatusColor } from "@/lib/utils";
import { Clock, MapPin, Phone, ShieldCheck, CheckCircle2, ChevronRight, ShoppingBag } from "lucide-react";
import Link from "next/link";

interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

interface Order {
  id: string;
  merchantName: string;
  merchantAddress?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: "placed" | "accepted" | "preparing" | "ready" | "picked_up" | "delivered" | "cancelled";
  otp: string;
  deliveryPartnerName?: string | null;
  deliveryPartnerPhone?: string | null;
  placedAt: any;
}

export default function OrderTrackingPage() {
  const router = useRouter();
  const params = useParams();
  const { user } = useAuth();
  const id = params.id as string;

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    if (!id) return;

    // Attach real-time Firestore listener to this order
    const unsubscribe = onSnapshot(
      doc(db, "orders", id),
      (docSnap) => {
        if (docSnap.exists()) {
          setOrder({ id: docSnap.id, ...docSnap.data() } as Order);
        } else {
          console.warn("Order not found");
          setOrder(null);
        }
        setLoading(false);
      },
      (error) => {
        console.error("Error listening to order status:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [id, user, router]);

  const getTimelineStep = (status: string) => {
    const steps = ["placed", "accepted", "preparing", "ready", "picked_up", "delivered"];
    const currentIndex = steps.indexOf(status);
    return currentIndex;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-surface p-4">
        <Card className="max-w-md w-full p-8 text-center border-border">
          <h2 className="font-heading text-lg font-bold text-foreground">Order Not Found</h2>
          <p className="text-xs text-secondary-text mt-2">
            The requested order ID does not exist or you do not have permission to view it.
          </p>
          <Link href="/" className="mt-6 inline-block">
            <Button size="sm">Back to Home</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const timelineIndex = getTimelineStep(order.orderStatus);
  const isCancelled = order.orderStatus === "cancelled";

  return (
    <div className="flex flex-col min-h-screen bg-surface pb-20 sm:pb-0">
      <CustomerHeader />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header Block */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-secondary-text">
              Order Details
            </span>
            <h1 className="font-heading text-lg sm:text-2xl font-extrabold text-foreground">
              Order ID: #{order.id.slice(0, 8)}
            </h1>
            <p className="text-xs text-secondary-text mt-0.5">
              Placed on {formatDate(order.placedAt)}
            </p>
          </div>

          <Badge variant="outline" className={`font-bold uppercase tracking-wider ${getStatusColor(order.orderStatus)}`}>
            {order.orderStatus === "picked_up" ? "Dispatched" : order.orderStatus}
          </Badge>
        </div>

        {/* Live Status Tracker Timeline */}
        {!isCancelled && (
          <Card className="mb-8">
            <CardContent className="p-6">
              <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text mb-6">
                Delivery Progress
              </h3>

              <div className="relative flex flex-col sm:flex-row justify-between gap-6 sm:gap-2">
                {/* Connection lines on desktop */}
                <div className="hidden sm:block absolute top-[18px] left-[10%] right-[10%] h-0.5 bg-slate-200 dark:bg-slate-800 -z-10">
                  <div
                    className="bg-primary h-full transition-all duration-500"
                    style={{ width: `${Math.max(0, (timelineIndex / 5) * 100)}%` }}
                  ></div>
                </div>

                {[
                  { key: "placed", label: "Order Placed" },
                  { key: "accepted", label: "Confirmed" },
                  { key: "preparing", label: "Preparing" },
                  { key: "ready", label: "Packed" },
                  { key: "picked_up", label: "Dispatched" },
                  { key: "delivered", label: "Delivered" },
                ].map((step, idx) => {
                  const isDone = timelineIndex >= idx;
                  const isCurrent = timelineIndex === idx;

                  return (
                    <div key={step.key} className="flex sm:flex-col items-center gap-3 sm:gap-2 text-center sm:flex-1">
                      <div
                        className={`h-9 w-9 rounded-full flex items-center justify-center border font-bold text-sm transition-all duration-300 ${
                          isDone
                            ? "bg-primary text-white border-primary shadow-sm"
                            : "bg-white text-secondary-text border-border"
                        } ${isCurrent ? "ring-4 ring-primary/20 scale-105" : ""}`}
                      >
                        {isDone && idx < timelineIndex ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          idx + 1
                        )}
                      </div>
                      <span
                        className={`text-xs font-bold ${
                          isDone ? "text-foreground" : "text-secondary-text"
                        } ${isCurrent ? "text-primary" : ""}`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* OTP Verification Prompt */}
        {order.orderStatus !== "delivered" && !isCancelled && (
          <Card className="bg-primary/5 border border-primary/20 mb-8 overflow-hidden">
            <CardContent className="p-6 flex flex-col sm:flex-row justify-between items-center gap-4">
              <div className="space-y-1.5 text-center sm:text-left">
                <div className="flex items-center justify-center sm:justify-start gap-1.5 text-primary text-sm font-bold">
                  <ShieldCheck className="h-5 w-5" />
                  <span>Secure Delivery Verification</span>
                </div>
                <p className="text-xs text-secondary-text max-w-md">
                  Please share this 4-digit code with the delivery partner only when you receive your package.
                </p>
              </div>

              <div className="bg-white border border-primary/20 px-6 py-3 rounded-xl shadow-sm text-center">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-secondary-text">
                  Delivery OTP
                </span>
                <span className="font-heading text-2xl font-black text-primary tracking-widest">
                  {order.otp}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Delivery Partner details */}
        {order.deliveryPartnerName && !isCancelled && (
          <Card className="mb-8 border-border shadow-sm">
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-secondary-text">
                  Your Rider
                </span>
                <h4 className="font-heading font-bold text-foreground mt-1">
                  {order.deliveryPartnerName}
                </h4>
                <p className="text-xs text-secondary-text">Delivering your order</p>
              </div>

              {order.deliveryPartnerPhone && (
                <a href={`tel:${order.deliveryPartnerPhone}`}>
                  <Button size="sm" variant="outline" className="flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    <span>Call Rider</span>
                  </Button>
                </a>
              )}
            </CardContent>
          </Card>
        )}

        {/* Items List & Summary */}
        <Card className="border-border shadow-sm">
          <CardContent className="p-6 space-y-6">
            <div>
              <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text pb-2 border-b border-border">
                Store: {order.merchantName}
              </h3>
              
              <div className="mt-4 space-y-3">
                {order.items.map((item) => (
                  <div key={item.productId} className="flex justify-between items-center text-xs font-semibold">
                    <span className="text-foreground">
                      {item.name} <span className="text-secondary-text font-normal">x{item.quantity}</span>
                    </span>
                    <span className="font-sans text-foreground">{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-border pt-4 space-y-2 text-xs font-semibold text-secondary-text">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-sans text-foreground">{formatCurrency(order.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                <span className="font-sans text-foreground">
                  {order.deliveryFee === 0 ? "Free" : formatCurrency(order.deliveryFee)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Tax & GST</span>
                <span className="font-sans text-foreground">{formatCurrency(order.tax)}</span>
              </div>
              
              <div className="flex justify-between items-center pt-3 border-t border-border font-heading font-extrabold text-sm sm:text-base text-foreground">
                <span>Paid via {order.paymentMethod}</span>
                <span className="font-sans text-primary">{formatCurrency(order.total)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      <CustomerBottomNav />
    </div>
  );
}
