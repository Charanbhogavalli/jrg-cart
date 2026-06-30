"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import CustomerHeader from "@/components/shared/Header";
import CustomerBottomNav from "@/components/shared/BottomNav";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { collection, addDoc, doc, setDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { formatCurrency, generateOTP } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";
import { MapPin, CreditCard, Banknote, ShieldAlert, ArrowLeft } from "lucide-react";
import Link from "next/link";

interface SavedAddress {
  id: string;
  label: string;
  addressLine1: string;
  landmark: string;
  phone: string;
}

export default function CheckoutPage() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const { items, merchant, subtotal, deliveryFee, tax, total, clearCart } = useCart();
  const { toast } = useToast();

  const [loading, setLoading] = useState(false);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "Razorpay">("COD");

  // New address form
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [label, setLabel] = useState("Home");
  const [addressLine1, setAddressLine1] = useState("");
  const [landmark, setLandmark] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [addressError, setAddressError] = useState("");

  useEffect(() => {
    if (!user) {
      router.push("/login?redirect=/checkout");
      return;
    }

    const fetchAddresses = async () => {
      try {
        const q = query(collection(db, "addresses"), where("userId", "==", user.uid));
        const snap = await getDocs(q);
        const fetched: SavedAddress[] = [];
        snap.forEach((doc) => {
          fetched.push({ id: doc.id, ...doc.data() } as SavedAddress);
        });
        setAddresses(fetched);
        if (fetched.length > 0) {
          setSelectedAddressId(fetched[0].id);
        } else {
          setShowAddressForm(true);
        }
      } catch (err) {
        console.error("Error fetching addresses:", err);
      }
    };
    fetchAddresses();
  }, [user, router]);

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddressError("");
    
    if (!addressLine1 || !landmark || !phoneInput) {
      setAddressError("Please fill out all address fields");
      return;
    }
    if (!/^\d{10}$/.test(phoneInput)) {
      setAddressError("Phone number must be exactly 10 digits");
      return;
    }

    setLoading(true);
    try {
      const addressData = {
        userId: user!.uid,
        label,
        addressLine1,
        landmark,
        phone: phoneInput,
        city: "Jangareddygudem",
        state: "Andhra Pradesh",
        createdAt: new Date(),
      };
      
      const docRef = await addDoc(collection(db, "addresses"), addressData);
      const newAddress = { id: docRef.id, ...addressData };
      
      setAddresses((prev) => [...prev, newAddress]);
      setSelectedAddressId(docRef.id);
      setShowAddressForm(false);
      
      // Reset form
      setAddressLine1("");
      setLandmark("");
      setPhoneInput("");
      
      toast("Address saved successfully!", "success");
    } catch (err) {
      console.error("Error saving address:", err);
      toast("Failed to save address", "error");
    } finally {
      setLoading(false);
    }
  };

  const handlePlaceOrder = async () => {
    const selectedAddress = addresses.find((a) => a.id === selectedAddressId);
    if (!selectedAddress) {
      toast("Please select or add a delivery address", "error");
      return;
    }
    if (!merchant || items.length === 0) {
      toast("Your cart is empty", "error");
      return;
    }

    setLoading(true);
    try {
      // 1. Generate Order details
      const orderOtp = generateOTP();
      const orderPayload = {
        customerId: user!.uid,
        customerName: profile?.displayName || "Customer",
        customerPhone: selectedAddress.phone,
        deliveryAddress: {
          label: selectedAddress.label,
          addressLine1: selectedAddress.addressLine1,
          landmark: selectedAddress.landmark,
          city: "Jangareddygudem",
          state: "Andhra Pradesh",
        },
        merchantId: merchant.id,
        merchantName: merchant.name,
        merchantPhone: "", // loaded dynamically or merchant.phone
        merchantLocation: merchant.location || { lat: 17.0428, lng: 81.1873 },
        items: items.map((i) => ({
          productId: i.id,
          name: i.name,
          price: i.price,
          quantity: i.quantity,
          isVeg: i.isVeg || false,
          image: i.image || "",
        })),
        subtotal,
        deliveryFee,
        tax,
        total,
        paymentMethod,
        paymentStatus: paymentMethod === "COD" ? "pending" : "paid", // Razorpay pays on completion of script
        orderStatus: "placed",
        deliveryPartnerId: null,
        deliveryPartnerName: null,
        deliveryPartnerPhone: null,
        otp: orderOtp,
        placedAt: new Date(),
        updatedAt: new Date(),
      };

      // If Razorpay, mock a script load & payment success flow
      if (paymentMethod === "Razorpay") {
        // Simulating Razorpay SDK Loading & Verification
        toast("Initiating Secure Gateway...", "info");
        await new Promise((resolve) => setTimeout(resolve, 1500));
        toast("Payment authorized successfully via Razorpay Sandbox", "success");
      }

      // Save order to firestore
      const orderRef = await addDoc(collection(db, "orders"), orderPayload);
      
      // Save log audit
      await addDoc(collection(db, "audit_logs"), {
        userId: user!.uid,
        userRole: "customer",
        action: "place_order",
        details: `Placed order ${orderRef.id} at merchant ${merchant.name} worth ${total}`,
        timestamp: new Date(),
      });

      clearCart();
      toast("Order placed successfully!", "success");
      router.push(`/orders/${orderRef.id}`);
    } catch (err) {
      console.error("Error placing order:", err);
      toast("Failed to place order. Try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  if (!user || items.length === 0) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary mb-4"></div>
        <p className="text-sm font-semibold text-secondary-text">Redirecting...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-surface pb-20 sm:pb-0">
      <CustomerHeader />

      <main className="flex-grow max-w-4xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-2 mb-6">
          <Link href="/cart" className="text-secondary-text hover:text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="font-heading text-2xl font-extrabold text-foreground">Checkout</h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Details */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Address selector */}
            <Card>
              <CardContent className="p-6">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text">
                    Delivery Address
                  </h3>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs font-bold"
                    onClick={() => setShowAddressForm(!showAddressForm)}
                  >
                    {showAddressForm ? "Cancel" : "Add Address"}
                  </Button>
                </div>

                {showAddressForm ? (
                  <form onSubmit={handleAddAddress} className="space-y-4">
                    {addressError && <p className="text-xs text-red-500 font-bold">{addressError}</p>}
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-secondary-text mb-1">Address Label</label>
                        <select
                          value={label}
                          onChange={(e) => setLabel(e.target.value)}
                          className="flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="Home">Home</option>
                          <option value="Work">Work / Office</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-secondary-text mb-1">Contact Phone</label>
                        <Input
                          type="tel"
                          placeholder="10-digit number"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Flat / House No. / Area Road</label>
                      <Input
                        placeholder="e.g. D.No: 12-4, Bypass Road near Temple"
                        value={addressLine1}
                        onChange={(e) => setAddressLine1(e.target.value)}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Landmark (Jangareddygudem)</label>
                      <Input
                        placeholder="e.g. Near RTC Bus Stand or College Ground"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                      />
                    </div>

                    <Button type="submit" size="sm" className="w-full" isLoading={loading}>
                      Save Address & Select
                    </Button>
                  </form>
                ) : (
                  <div className="space-y-3">
                    {addresses.length === 0 ? (
                      <p className="text-xs text-secondary-text italic">No addresses saved. Please add one.</p>
                    ) : (
                      addresses.map((addr) => (
                        <label
                          key={addr.id}
                          className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                            selectedAddressId === addr.id
                              ? "border-primary bg-primary/5 text-foreground"
                              : "border-border bg-white text-secondary-text hover:border-slate-300"
                          }`}
                        >
                          <input
                            type="radio"
                            name="savedAddress"
                            checked={selectedAddressId === addr.id}
                            onChange={() => setSelectedAddressId(addr.id)}
                            className="mt-1"
                          />
                          <div className="text-xs font-semibold leading-relaxed">
                            <span className="inline-block font-extrabold uppercase bg-slate-100 dark:bg-slate-800 text-[10px] text-foreground px-2 py-0.5 rounded mr-2">
                              {addr.label}
                            </span>
                            <span className="block font-bold text-foreground mt-1">{addr.addressLine1}</span>
                            <span className="block">Landmark: {addr.landmark}</span>
                            <span className="block mt-1">Phone: {addr.phone}</span>
                          </div>
                        </label>
                      ))
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Payment options */}
            <Card>
              <CardContent className="p-6">
                <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text mb-4">
                  Payment Method
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <label
                    className={`flex flex-col items-center p-4 border rounded-xl cursor-pointer transition-all ${
                      paymentMethod === "COD"
                        ? "border-primary bg-primary/5 text-primary font-bold"
                        : "border-border bg-white text-secondary-text hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentType"
                      checked={paymentMethod === "COD"}
                      onChange={() => setPaymentMethod("COD")}
                      className="sr-only"
                    />
                    <Banknote className="h-6 w-6 mb-2" />
                    <span className="text-xs">Cash on Delivery</span>
                  </label>

                  <label
                    className={`flex flex-col items-center p-4 border rounded-xl cursor-pointer transition-all ${
                      paymentMethod === "Razorpay"
                        ? "border-primary bg-primary/5 text-primary font-bold"
                        : "border-border bg-white text-secondary-text hover:border-slate-300"
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentType"
                      checked={paymentMethod === "Razorpay"}
                      onChange={() => setPaymentMethod("Razorpay")}
                      className="sr-only"
                    />
                    <CreditCard className="h-6 w-6 mb-2" />
                    <span className="text-xs">Razorpay Online</span>
                  </label>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column Checkout summary */}
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-4">
                <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text pb-2 border-b border-border">
                  Order Summary
                </h3>

                {merchant && (
                  <div className="text-xs font-bold text-foreground">
                    Ordering from: <span className="text-primary">{merchant.name}</span>
                  </div>
                )}

                <div className="max-h-48 overflow-y-auto space-y-2 border-b border-border pb-3">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between text-xs font-semibold text-secondary-text">
                      <span className="line-clamp-1 w-2/3">
                        {item.name} <span className="text-[10px] text-foreground">x{item.quantity}</span>
                      </span>
                      <span className="font-sans text-foreground">{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 text-xs font-semibold text-secondary-text pb-2 border-b border-border">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-sans text-foreground">{formatCurrency(subtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery Fee</span>
                    <span className="font-sans text-foreground">
                      {deliveryFee === 0 ? "Free" : formatCurrency(deliveryFee)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Taxes & GST</span>
                    <span className="font-sans text-foreground">{formatCurrency(tax)}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center font-heading font-extrabold text-base text-foreground">
                  <span>Grand Total</span>
                  <span className="font-sans text-primary">{formatCurrency(total)}</span>
                </div>

                <Button
                  onClick={handlePlaceOrder}
                  className="w-full mt-4"
                  isLoading={loading}
                >
                  Place Order ({paymentMethod === "COD" ? "COD" : "Pay Online"})
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <CustomerBottomNav />
    </div>
  );
}
