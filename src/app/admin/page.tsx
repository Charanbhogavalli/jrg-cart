"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { collection, query, getDocs, doc, updateDoc, addDoc, onSnapshot, limit, orderBy } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatCurrency, formatDate, getStatusColor } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";
import { Shield, Users, Store, Tag, ClipboardList, LogOut, Check, X, ShieldAlert } from "lucide-react";

interface Merchant {
  id: string;
  name: string;
  type: string;
  address: string;
  status: string;
  phone: string;
}

interface DeliveryDriver {
  id: string;
  name: string;
  phone: string;
  vehicleNumber: string;
  status: string;
}

interface Coupon {
  id: string;
  code: string;
  discountType: "flat" | "percentage";
  discountValue: number;
  minOrderValue: number;
  active: boolean;
}

interface AuditLog {
  id: string;
  userId: string;
  userRole: string;
  action: string;
  details: string;
  timestamp: any;
}

export default function AdminDashboard() {
  const router = useRouter();
  const { user, profile, logout } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<"merchants" | "delivery" | "coupons" | "logs">("merchants");

  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [drivers, setDrivers] = useState<DeliveryDriver[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [loading, setLoading] = useState(true);

  // New Coupon form
  const [showCouponForm, setShowCouponForm] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponType, setCouponType] = useState<"flat" | "percentage">("flat");
  const [couponValue, setCouponValue] = useState("");
  const [couponMinOrder, setCouponMinOrder] = useState("");
  const [submittingCoupon, setSubmittingCoupon] = useState(false);

  useEffect(() => {
    if (!user || profile?.role !== "admin") {
      router.push("/login?message=admin-access");
      return;
    }

    // 1. Fetch Merchants
    const unsubscribeMerchants = onSnapshot(collection(db, "merchants"), (snapshot) => {
      const fetched: Merchant[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as Merchant);
      });
      setMerchants(fetched);
    });

    // 2. Fetch Drivers
    const unsubscribeDrivers = onSnapshot(collection(db, "delivery_profiles"), (snapshot) => {
      const fetched: DeliveryDriver[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as DeliveryDriver);
      });
      setDrivers(fetched);
    });

    // 3. Fetch Coupons
    const unsubscribeCoupons = onSnapshot(collection(db, "coupons"), (snapshot) => {
      const fetched: Coupon[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as Coupon);
      });
      setCoupons(fetched);
    });

    // 4. Fetch Audit Logs
    const qLogs = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(25));
    const unsubscribeLogs = onSnapshot(qLogs, (snapshot) => {
      const fetched: AuditLog[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as AuditLog);
      });
      setAuditLogs(fetched);
      setLoading(false);
    });

    return () => {
      unsubscribeMerchants();
      unsubscribeDrivers();
      unsubscribeCoupons();
      unsubscribeLogs();
    };
  }, [user, profile, router]);

  const handleUpdateMerchantStatus = async (merchantId: string, nextStatus: string) => {
    try {
      // Update both merchant doc and user doc role profile status
      await updateDoc(doc(db, "merchants", merchantId), { status: nextStatus });
      await updateDoc(doc(db, "users", merchantId), { status: nextStatus });
      
      toast(`Merchant status updated to ${nextStatus}`, "success");
      
      await addDoc(collection(db, "audit_logs"), {
        userId: user!.uid,
        userRole: "admin",
        action: "update_merchant_status",
        details: `Updated merchant ${merchantId} status to ${nextStatus}`,
        timestamp: new Date(),
      });
    } catch (err) {
      console.error(err);
      toast("Failed to update merchant", "error");
    }
  };

  const handleUpdateDriverStatus = async (driverId: string, nextStatus: string) => {
    try {
      await updateDoc(doc(db, "delivery_profiles", driverId), { status: nextStatus });
      await updateDoc(doc(db, "users", driverId), { status: nextStatus });
      
      toast(`Rider status updated to ${nextStatus}`, "success");

      await addDoc(collection(db, "audit_logs"), {
        userId: user!.uid,
        userRole: "admin",
        action: "update_rider_status",
        details: `Updated rider ${driverId} status to ${nextStatus}`,
        timestamp: new Date(),
      });
    } catch (err) {
      console.error(err);
      toast("Failed to update rider status", "error");
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode || !couponValue) {
      toast("Code and value are required", "error");
      return;
    }

    setSubmittingCoupon(true);
    try {
      await addDoc(collection(db, "coupons"), {
        code: couponCode.toUpperCase().replace(/\s+/g, ""),
        discountType: couponType,
        discountValue: parseFloat(couponValue),
        minOrderValue: parseFloat(couponMinOrder) || 0,
        active: true,
        createdAt: new Date(),
      });
      toast("Coupon added successfully!", "success");
      setShowCouponForm(false);
      setCouponCode("");
      setCouponValue("");
      setCouponMinOrder("");
    } catch (err) {
      console.error(err);
      toast("Failed to add coupon", "error");
    } finally {
      setSubmittingCoupon(false);
    }
  };

  const handleToggleCoupon = async (couponId: string, currentActive: boolean) => {
    try {
      await updateDoc(doc(db, "coupons", couponId), {
        active: !currentActive,
      });
      toast("Coupon status toggled", "success");
    } catch (err) {
      console.error(err);
      toast("Failed to toggle coupon", "error");
    }
  };

  if (!user || profile?.role !== "admin") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col md:flex-row">
      {/* Sidebar navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-white flex-shrink-0 flex flex-col justify-between p-6">
        <div className="space-y-8">
          <div className="flex items-center gap-2 text-primary font-heading font-black text-2xl">
            <Shield className="h-6 w-6" />
            <span>JRG SuperAdmin</span>
          </div>

          <div className="space-y-1.5">
            <button
              onClick={() => setActiveTab("merchants")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "merchants" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Store className="h-4 w-4" />
              <span>Sellers Onboarding</span>
            </button>

            <button
              onClick={() => setActiveTab("delivery")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "delivery" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Riders Roster</span>
            </button>

            <button
              onClick={() => setActiveTab("coupons")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "coupons" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Tag className="h-4 w-4" />
              <span>Discount Coupons</span>
            </button>

            <button
              onClick={() => setActiveTab("logs")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "logs" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <ClipboardList className="h-4 w-4" />
              <span>Audit logs</span>
            </button>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="w-full text-slate-300 border-slate-700 hover:bg-slate-800 hover:text-white mt-8"
          onClick={logout}
        >
          <LogOut className="h-4 w-4 mr-2" />
          <span>Logout</span>
        </Button>
      </aside>

      {/* Main viewport */}
      <main className="flex-grow p-6 sm:p-10 overflow-y-auto">
        <div className="flex justify-between items-center mb-8 border-b border-border pb-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-secondary-text">Admin Panel</span>
            <h1 className="font-heading text-2xl font-black text-foreground mt-1">
              Global Platform Control
            </h1>
          </div>
        </div>

        {/* Tab 1: Merchants Onboarding */}
        {activeTab === "merchants" && (
          <div className="space-y-6">
            <h2 className="font-heading text-lg font-bold text-foreground">Sellers & Stores</h2>
            <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
              <table className="min-w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900 border-b border-border text-[10px] font-bold uppercase tracking-wider text-secondary-text">
                  <tr>
                    <th className="p-4">Store Name</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Phone / Address</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {merchants.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-secondary-text italic">No sellers registered.</td>
                    </tr>
                  ) : (
                    merchants.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4 font-bold">{m.name}</td>
                        <td className="p-4 capitalize">{m.type}</td>
                        <td className="p-4">
                          <p>{m.phone}</p>
                          <p className="text-[10px] text-slate-400">{m.address}</p>
                        </td>
                        <td className="p-4">
                          <Badge variant="outline" className={`font-bold text-[9px] uppercase ${getStatusColor(m.status)}`}>
                            {m.status}
                          </Badge>
                        </td>
                        <td className="p-4 text-right space-x-2">
                          {m.status === "pending" && (
                            <Button size="sm" className="h-8 px-3 text-[10px] uppercase font-bold" onClick={() => handleUpdateMerchantStatus(m.id, "active")}>
                              Approve
                            </Button>
                          )}
                          {m.status === "active" && (
                            <Button variant="outline" size="sm" className="h-8 px-3 text-[10px] uppercase font-bold text-red-500 hover:bg-red-50 hover:text-red-600" onClick={() => handleUpdateMerchantStatus(m.id, "suspended")}>
                              Suspend
                            </Button>
                          )}
                          {m.status === "suspended" && (
                            <Button size="sm" className="h-8 px-3 text-[10px] uppercase font-bold" onClick={() => handleUpdateMerchantStatus(m.id, "active")}>
                              Reactivate
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Riders Roster */}
        {activeTab === "delivery" && (
          <div className="space-y-6">
            <h2 className="font-heading text-lg font-bold text-foreground">Delivery Squad</h2>
            <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
              <table className="min-w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900 border-b border-border text-[10px] font-bold uppercase tracking-wider text-secondary-text">
                  <tr>
                    <th className="p-4">Driver Name</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Vehicle Number</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {drivers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-secondary-text italic">No riders registered.</td>
                    </tr>
                  ) : (
                    drivers.map((d) => (
                      <tr key={d.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4 font-bold">{d.name}</td>
                        <td className="p-4">{d.phone}</td>
                        <td className="p-4">{d.vehicleNumber}</td>
                        <td className="p-4">
                          <Badge variant="outline" className={`font-bold text-[9px] uppercase ${getStatusColor(d.status)}`}>
                            {d.status}
                          </Badge>
                        </td>
                        <td className="p-4 text-right space-x-2">
                          {d.status === "pending" && (
                            <Button size="sm" className="h-8 px-3 text-[10px] uppercase font-bold" onClick={() => handleUpdateDriverStatus(d.id, "active")}>
                              Approve
                            </Button>
                          )}
                          {d.status === "active" && (
                            <Button variant="outline" size="sm" className="h-8 px-3 text-[10px] uppercase font-bold text-red-500 hover:bg-red-50 hover:text-red-600" onClick={() => handleUpdateDriverStatus(d.id, "suspended")}>
                              Suspend
                            </Button>
                          )}
                          {d.status === "suspended" && (
                            <Button size="sm" className="h-8 px-3 text-[10px] uppercase font-bold" onClick={() => handleUpdateDriverStatus(d.id, "active")}>
                              Reactivate
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Coupons */}
        {activeTab === "coupons" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="font-heading text-lg font-bold text-foreground">Discount Coupons</h2>
              <Button size="sm" onClick={() => setShowCouponForm(!showCouponForm)}>
                {showCouponForm ? "Cancel" : "Create Coupon"}
              </Button>
            </div>

            {showCouponForm && (
              <Card>
                <CardContent className="p-6">
                  <form onSubmit={handleAddCoupon} className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Coupon Code</label>
                      <Input
                        placeholder="e.g. WELCOME50"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Discount Type</label>
                      <select
                        value={couponType}
                        onChange={(e) => setCouponType(e.target.value as any)}
                        className="flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="flat">Flat Cash Discount (₹)</option>
                        <option value="percentage">Percentage Discount (%)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Discount Value</label>
                      <Input
                        type="number"
                        placeholder="e.g. 50"
                        value={couponValue}
                        onChange={(e) => setCouponValue(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Min Order Value (₹)</label>
                      <Input
                        type="number"
                        placeholder="e.g. 199"
                        value={couponMinOrder}
                        onChange={(e) => setCouponMinOrder(e.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-2 md:col-span-4 pt-2">
                      <Button type="submit" size="sm" className="w-full" isLoading={submittingCoupon}>
                        Save Discount Coupon
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {coupons.length === 0 ? (
                <p className="text-xs text-secondary-text italic">No discount coupons found.</p>
              ) : (
                coupons.map((c) => (
                  <Card key={c.id}>
                    <CardContent className="p-5 flex justify-between items-center gap-4">
                      <div>
                        <span className="bg-slate-100 border border-border px-2.5 py-1 rounded text-sm font-black text-foreground tracking-wide font-mono">
                          {c.code}
                        </span>
                        <p className="text-[10px] font-bold text-primary mt-2">
                          Save {c.discountType === "percentage" ? `${c.discountValue}%` : formatCurrency(c.discountValue)} 
                          {c.minOrderValue > 0 && ` on orders above ${formatCurrency(c.minOrderValue)}`}
                        </p>
                      </div>

                      <button
                        onClick={() => handleToggleCoupon(c.id, c.active)}
                        className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer border ${
                          c.active
                            ? "bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
                            : "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
                        }`}
                      >
                        {c.active ? "Active" : "Disabled"}
                      </button>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Audit Logs */}
        {activeTab === "logs" && (
          <div className="space-y-6">
            <h2 className="font-heading text-lg font-bold text-foreground">Audit logs Trail</h2>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-secondary-text italic">No operations logged.</p>
            ) : (
              <div className="space-y-3">
                {auditLogs.map((log) => (
                  <Card key={log.id} className="border-l-4 border-l-slate-400">
                    <CardContent className="p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 text-xs font-semibold">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {log.userRole}
                          </span>
                          <span className="text-foreground font-black capitalize">{log.action.replace(/_/g, " ")}</span>
                        </div>
                        <p className="text-secondary-text text-[11px] font-medium">{log.details}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 font-medium">
                        {formatDate(log.timestamp)}
                      </span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
