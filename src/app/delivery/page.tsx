"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { collection, query, where, onSnapshot, doc, updateDoc, addDoc, getDoc, runTransaction } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatCurrency, formatDate, getStatusColor } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";
import { Truck, Power, MapPin, ClipboardList, Wallet, KeyRound, LogOut, CheckCircle2 } from "lucide-react";

interface Order {
  id: string;
  merchantName: string;
  merchantAddress?: string;
  deliveryAddress: { addressLine1: string; landmark: string; phone?: string };
  customerName: string;
  customerPhone: string;
  total: number;
  orderStatus: string;
  otp: string;
  deliveryFee: number;
  deliveryPartnerId?: string | null;
  placedAt: any;
}

export default function DeliveryDashboard() {
  const router = useRouter();
  const { user, profile, logout } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<"orders" | "wallet" | "history">("orders");
  const [isOnline, setIsOnline] = useState(false);
  const [balance, setBalance] = useState(0);

  const [orders, setOrders] = useState<Order[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);

  // OTP form
  const [otpInput, setOtpInput] = useState("");
  const [otpOrderId, setOtpOrderId] = useState("");
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  useEffect(() => {
    if (!user || profile?.role !== "delivery") {
      router.push("/login?message=delivery-access");
      return;
    }

    // 1. Fetch delivery profile details (shift online status, wallet balance)
    const unsubscribeProfile = onSnapshot(doc(db, "delivery_profiles", user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setIsOnline(data.status === "online");
        setBalance(data.balance || 0);
      }
    });

    // 2. Listen to ALL orders ready for dispatch
    const qReady = query(collection(db, "orders"), where("orderStatus", "==", "ready"));
    const unsubscribeReady = onSnapshot(qReady, (snapshot) => {
      const fetched: Order[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as Order);
      });
      setOrders(fetched);
      setLoadingOrders(false);
    });

    // 3. Listen to MY active assigned orders
    const qMy = query(
      collection(db, "orders"),
      where("deliveryPartnerId", "==", user.uid)
    );
    const unsubscribeMy = onSnapshot(qMy, (snapshot) => {
      const fetched: Order[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as Order);
      });
      setMyOrders(fetched);
    });

    return () => {
      unsubscribeProfile();
      unsubscribeReady();
      unsubscribeMy();
    };
  }, [user, profile, router]);

  const handleToggleOnline = async () => {
    try {
      const nextStatus = isOnline ? "offline" : "online";
      await updateDoc(doc(db, "delivery_profiles", user!.uid), {
        status: nextStatus,
      });
      setIsOnline(!isOnline);
      toast(nextStatus === "online" ? "Shift Started! You are now Online." : "Shift Ended. Offline.", "info");
    } catch (err) {
      console.error(err);
      toast("Failed to toggle shift status", "error");
    }
  };

  const handleAcceptOrder = async (orderId: string) => {
    if (!isOnline) {
      toast("Please start your shift (go Online) to accept orders.", "warning");
      return;
    }

    try {
      // Assign driver to order
      await updateDoc(doc(db, "orders", orderId), {
        deliveryPartnerId: user!.uid,
        deliveryPartnerName: profile?.displayName || "Rider",
        deliveryPartnerPhone: profile?.phoneNumber || "",
        orderStatus: "picked_up", // Move order to Dispatched status
        updatedAt: new Date(),
      });

      // Update current order in delivery profile
      await updateDoc(doc(db, "delivery_profiles", user!.uid), {
        currentOrderIndex: orderId,
      });

      toast("Order accepted! Navigate to merchant location.", "success");
      
      // Save log audit
      await addDoc(collection(db, "audit_logs"), {
        userId: user!.uid,
        userRole: "delivery",
        action: "accept_delivery",
        details: `Rider accepted order ${orderId} for delivery`,
        timestamp: new Date(),
      });
    } catch (err) {
      console.error(err);
      toast("Failed to accept order", "error");
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeOrder = myOrders.find((o) => o.id === otpOrderId);
    if (!activeOrder) return;

    if (otpInput !== activeOrder.otp) {
      toast("Incorrect OTP. Verification failed.", "error");
      return;
    }

    setVerifyingOtp(true);
    try {
      // Run transactional update to ensure balance and order status are saved atomically
      const orderRef = doc(db, "orders", otpOrderId);
      const profileRef = doc(db, "delivery_profiles", user!.uid);

      await runTransaction(db, async (transaction) => {
        const orderSnap = await transaction.get(orderRef);
        const profileSnap = await transaction.get(profileRef);

        if (!orderSnap.exists() || !profileSnap.exists()) {
          throw new Error("Document does not exist");
        }

        const data = orderSnap.data();
        const riderData = profileSnap.data();

        // 1. Update order status
        transaction.update(orderRef, {
          orderStatus: "delivered",
          paymentStatus: "paid", // Completed orders are paid
          deliveredAt: new Date(),
          updatedAt: new Date(),
        });

        // 2. Increment rider's wallet balance (earn 100% of delivery fee, min ₹30)
        const payout = Math.max(30, data.deliveryFee || 30);
        const newBalance = (riderData.balance || 0) + payout;
        transaction.update(profileRef, {
          balance: newBalance,
          currentOrderIndex: null,
        });

        // 3. Log rider earnings transaction
        const txnRef = doc(collection(db, "delivery_transactions"));
        transaction.set(txnRef, {
          deliveryPartnerId: user!.uid,
          amount: payout,
          type: "earning",
          description: `Delivery fee payout for Order #${otpOrderId.slice(0, 8)}`,
          timestamp: new Date(),
        });
      });

      toast("Order delivered successfully! Payout credited to wallet.", "success");
      
      // Reset state
      setOtpInput("");
      setOtpOrderId("");
    } catch (err) {
      console.error("Error during OTP transaction:", err);
      toast("Failed to verify delivery. Try again.", "error");
    } finally {
      setVerifyingOtp(false);
    }
  };

  if (!user || profile?.role !== "delivery") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
      </div>
    );
  }

  const activeDeliveries = myOrders.filter((o) => o.orderStatus === "picked_up");
  const pastDeliveries = myOrders.filter((o) => o.orderStatus === "delivered");
  const availableOrders = orders.filter((o) => !o.deliveryPartnerId);

  return (
    <div className="min-h-screen bg-surface flex flex-col md:flex-row">
      
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-white flex-shrink-0 flex flex-col justify-between p-6">
        <div className="space-y-8">
          <div className="flex items-center gap-2 text-primary font-heading font-black text-2xl">
            <Truck className="h-6 w-6" />
            <span>JRG Cart</span>
          </div>

          <div className="space-y-1.5">
            <button
              onClick={() => setActiveTab("orders")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "orders" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              <span>Deliveries</span>
              {availableOrders.length > 0 && isOnline && (
                <span className="ml-auto bg-red-500 text-white text-[9px] h-5 w-5 rounded-full flex items-center justify-center">
                  {availableOrders.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("wallet")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "wallet" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Wallet className="h-4 w-4" />
              <span>Rider Wallet</span>
            </button>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 mt-8 space-y-4">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-400">Shift Duty</span>
            <button
              onClick={handleToggleOnline}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] uppercase tracking-wider cursor-pointer ${
                isOnline ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
              }`}
            >
              <Power className="h-3 w-3" />
              <span>{isOnline ? "Online" : "Offline"}</span>
            </button>
          </div>
          
          <Button
            variant="outline"
            size="sm"
            className="w-full text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white"
            onClick={logout}
          >
            <LogOut className="h-4 w-4 mr-2" />
            <span>Logout</span>
          </Button>
        </div>
      </aside>

      {/* Main Viewport */}
      <main className="flex-grow p-6 sm:p-10 overflow-y-auto">
        
        {/* Title */}
        <div className="flex justify-between items-center mb-8 border-b border-border pb-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-secondary-text">Delivery Fleet</span>
            <h1 className="font-heading text-2xl font-black text-foreground mt-1">
              Rider Panel: {profile.displayName}
            </h1>
          </div>
        </div>

        {/* Tab 1: Deliveries */}
        {activeTab === "orders" && (
          <div className="space-y-8">
            
            {/* Active Delivery Assigned (Needs Verification Code) */}
            {activeDeliveries.length > 0 && (
              <div>
                <h2 className="font-heading text-lg font-bold text-foreground mb-4">Active Delivery Job</h2>
                <div className="space-y-4">
                  {activeDeliveries.map((order) => (
                    <Card key={order.id} className="border-l-4 border-l-orange-500 bg-orange-500/5">
                      <CardContent className="p-6 space-y-4">
                        <div className="flex justify-between">
                          <span className="text-xs font-black text-slate-700 uppercase">Dispatched Job #{order.id.slice(0, 8)}</span>
                          <Badge variant="warning">In Transit</Badge>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-semibold">
                          <div className="space-y-2">
                            <h4 className="text-primary font-bold">1. Pickup Address</h4>
                            <p className="text-foreground">{order.merchantName}</p>
                            <p className="text-secondary-text">{order.merchantAddress || "Jangareddygudem Market"}</p>
                          </div>

                          <div className="space-y-2">
                            <h4 className="text-secondary font-bold">2. Delivery Address</h4>
                            <p className="text-foreground">{order.customerName} ({order.customerPhone})</p>
                            <p className="text-secondary-text">
                              {order.deliveryAddress.addressLine1}, {order.deliveryAddress.landmark}
                            </p>
                          </div>
                        </div>

                        {/* Customer OTP entry verification form */}
                        <form
                          onSubmit={handleVerifyOTP}
                          className="border-t border-border pt-4 flex flex-col sm:flex-row items-center gap-3"
                        >
                          <div className="flex items-center gap-2 flex-grow w-full">
                            <KeyRound className="h-4 w-4 text-secondary-text flex-shrink-0" />
                            <Input
                              placeholder="Enter 4-Digit Customer OTP Code..."
                              value={otpOrderId === order.id ? otpInput : ""}
                              onChange={(e) => {
                                setOtpOrderId(order.id);
                                setOtpInput(e.target.value);
                              }}
                              className="bg-white border-border"
                              maxLength={4}
                            />
                          </div>
                          <Button
                            type="submit"
                            size="sm"
                            className="w-full sm:w-auto font-bold"
                            isLoading={verifyingOtp && otpOrderId === order.id}
                          >
                            Verify & Complete Delivery
                          </Button>
                        </form>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Available Orders Ready for dispatch */}
            <div>
              <h2 className="font-heading text-lg font-bold text-foreground mb-4">
                Available Orders for Dispatch ({availableOrders.length})
              </h2>

              {!isOnline ? (
                <Card className="p-8 text-center text-secondary-text italic text-xs border-dashed border-2">
                  Go Online to see orders ready for delivery.
                </Card>
              ) : loadingOrders ? (
                <div className="h-20 bg-white rounded-xl animate-pulse"></div>
              ) : availableOrders.length === 0 ? (
                <Card className="p-8 text-center text-secondary-text italic text-xs">
                  No orders awaiting dispatch right now. Checking Jangareddygudem hub...
                </Card>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {availableOrders.map((order) => (
                    <Card key={order.id}>
                      <CardContent className="p-5 space-y-4">
                        <div className="flex justify-between items-center">
                          <span className="font-heading font-extrabold text-sm text-foreground">
                            Order ID: #{order.id.slice(0, 8)}
                          </span>
                          <span className="text-[10px] text-secondary-text">{formatDate(order.placedAt)}</span>
                        </div>

                        <div className="text-xs font-semibold space-y-2 pt-2 border-t border-border text-secondary-text">
                          <p>
                            Pickup: <span className="text-foreground font-bold">{order.merchantName}</span>
                          </p>
                          <p>
                            Destination: {order.deliveryAddress.addressLine1}, {order.deliveryAddress.landmark}
                          </p>
                          <p className="text-primary font-bold">
                            Delivery Earning Payout: {formatCurrency(Math.max(30, order.deliveryFee || 30))}
                          </p>
                        </div>

                        <Button
                          size="sm"
                          className="w-full font-bold h-9"
                          onClick={() => handleAcceptOrder(order.id)}
                        >
                          Accept & Dispatch
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Wallet */}
        {activeTab === "wallet" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <Card className="lg:col-span-1 border-primary/20 bg-primary/5">
              <CardContent className="p-6 text-center space-y-3">
                <Wallet className="h-10 w-10 text-primary mx-auto" />
                <h3 className="text-sm font-bold uppercase tracking-wider text-secondary-text">
                  Wallet Balance
                </h3>
                <p className="font-sans font-black text-3xl text-primary">{formatCurrency(balance)}</p>
                <p className="text-[10px] text-secondary-text">Daily earnings are consolidated automatically.</p>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardContent className="p-6">
                <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text mb-4">
                  Earnings History Log
                </h3>
                {pastDeliveries.length === 0 ? (
                  <p className="text-xs text-secondary-text italic py-6">No payouts recorded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {pastDeliveries.map((d) => (
                      <div key={d.id} className="flex justify-between items-center p-3 border border-border rounded-lg text-xs font-semibold">
                        <div>
                          <p className="text-foreground">Delivery Order #{d.id.slice(0, 8)}</p>
                          <span className="text-[10px] text-secondary-text">{d.merchantName}</span>
                        </div>
                        <span className="text-green-600 font-bold font-sans">+{formatCurrency(Math.max(30, d.deliveryFee || 30))}</span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
