"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import CustomerHeader from "@/components/shared/Header";
import CustomerBottomNav from "@/components/shared/BottomNav";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatCurrency, formatDate, getStatusColor } from "@/lib/utils";
import { ClipboardList, ChevronRight, Clock } from "lucide-react";

interface Order {
  id: string;
  merchantName: string;
  total: number;
  orderStatus: string;
  placedAt: any;
  items: { name: string; quantity: number }[];
}

export default function OrderHistoryPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      router.push("/login");
      return;
    }

    const fetchOrders = async () => {
      try {
        const q = query(
          collection(db, "orders"),
          where("customerId", "==", user.uid),
          orderBy("placedAt", "desc")
        );
        const snap = await getDocs(q);
        const fetchedOrders: Order[] = [];
        snap.forEach((doc) => {
          fetchedOrders.push({ id: doc.id, ...doc.data() } as Order);
        });
        setOrders(fetchedOrders);
      } catch (err) {
        console.error("Error fetching orders:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, [user, router]);

  return (
    <div className="flex flex-col min-h-screen bg-surface pb-20 sm:pb-0">
      <CustomerHeader />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground mb-6">
          Your Orders
        </h1>

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="bg-white h-24 border border-border rounded-xl animate-pulse"></div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="bg-white border border-border rounded-xl p-12 text-center shadow-sm max-w-md mx-auto mt-12">
            <ClipboardList className="h-16 w-16 text-muted-foreground/60 mx-auto mb-4" />
            <h3 className="font-heading text-lg font-bold text-foreground">No orders yet</h3>
            <p className="text-xs text-secondary-text mt-2 max-w-xs mx-auto">
              You haven't placed any orders in Jangareddygudem yet. Start exploring local restaurants and marts!
            </p>
            <Link href="/">
              <Button className="mt-6" size="sm">
                Explore Outlets
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <Link key={order.id} href={`/orders/${order.id}`} className="block group">
                <Card className="hover:border-primary/50 transition-all">
                  <CardContent className="p-4 sm:p-6 flex justify-between items-center gap-4">
                    <div className="space-y-1.5 flex-grow">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-heading font-extrabold text-sm sm:text-base text-foreground group-hover:text-primary transition-colors">
                          {order.merchantName}
                        </h4>
                        <Badge variant="outline" className={`text-[10px] font-bold uppercase tracking-wider ${getStatusColor(order.orderStatus)}`}>
                          {order.orderStatus === "picked_up" ? "Dispatched" : order.orderStatus}
                        </Badge>
                      </div>

                      <p className="text-xs text-secondary-text line-clamp-1 max-w-md">
                        {order.items.map((i) => `${i.name} (${i.quantity})`).join(", ")}
                      </p>

                      <div className="flex items-center gap-4 text-[10px] font-bold text-secondary-text pt-2">
                        <span className="font-sans text-foreground">
                          {formatCurrency(order.total)}
                        </span>
                        <div className="flex items-center gap-1 border-l border-border pl-4">
                          <Clock className="h-3 w-3" />
                          <span>{formatDate(order.placedAt)}</span>
                        </div>
                      </div>
                    </div>

                    <ChevronRight className="h-5 w-5 text-secondary-text group-hover:text-primary transition-colors flex-shrink-0" />
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </main>

      <CustomerBottomNav />
    </div>
  );
}
