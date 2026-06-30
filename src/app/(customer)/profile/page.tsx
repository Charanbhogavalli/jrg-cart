"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import CustomerHeader from "@/components/shared/Header";
import CustomerBottomNav from "@/components/shared/BottomNav";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { collection, query, where, getDocs, deleteDoc, doc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useToast } from "@/context/ToastContext";
import { User, Mail, Phone, MapPin, Trash2, Shield, LogOut } from "lucide-react";

interface SavedAddress {
  id: string;
  label: string;
  addressLine1: string;
  landmark: string;
  phone: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, profile, logout } = useAuth();
  const { toast } = useToast();

  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      router.push("/login");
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
      } catch (err) {
        console.error("Error fetching addresses:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchAddresses();
  }, [user, router]);

  const handleDeleteAddress = async (id: string) => {
    if (!confirm("Are you sure you want to delete this address?")) return;
    try {
      await deleteDoc(doc(db, "addresses", id));
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      toast("Address deleted", "info");
    } catch (err) {
      console.error("Error deleting address:", err);
      toast("Failed to delete address", "error");
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  if (!user || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-surface pb-20 sm:pb-0">
      <CustomerHeader />

      <main className="flex-grow max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground mb-6">
          Your Profile
        </h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Account Details */}
          <div className="md:col-span-1 space-y-6">
            <Card>
              <CardContent className="p-6 text-center space-y-4">
                <div className="h-20 w-20 bg-primary/10 text-primary border border-primary/20 rounded-full flex items-center justify-center mx-auto">
                  <User className="h-10 w-10" />
                </div>

                <div>
                  <h3 className="font-heading font-extrabold text-foreground text-base">
                    {profile.displayName}
                  </h3>
                  <span className="inline-block bg-slate-100 dark:bg-slate-800 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded text-secondary-text mt-1">
                    {profile.role}
                  </span>
                </div>

                <div className="border-t border-border pt-4 text-left space-y-3 text-xs font-semibold text-secondary-text">
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-slate-400" />
                    <span className="truncate text-foreground">{profile.email}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="h-4 w-4 text-slate-400" />
                    <span className="text-foreground">{profile.phoneNumber}</span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-red-500 hover:text-red-600 hover:bg-red-50 border-red-200"
                  onClick={handleLogout}
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  <span>Logout</span>
                </Button>
              </CardContent>
            </Card>
          </div>

          {/* Saved Addresses List */}
          <div className="md:col-span-2 space-y-6">
            <Card>
              <CardContent className="p-6">
                <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text mb-4">
                  Saved Addresses
                </h3>

                {loading ? (
                  <div className="space-y-2 animate-pulse">
                    <div className="h-16 bg-slate-100 rounded-lg"></div>
                    <div className="h-16 bg-slate-100 rounded-lg"></div>
                  </div>
                ) : addresses.length === 0 ? (
                  <p className="text-xs text-secondary-text italic text-center py-6">
                    No addresses saved yet. They will appear here when you add them on checkout.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {addresses.map((addr) => (
                      <div
                        key={addr.id}
                        className="flex justify-between items-start p-4 border border-border bg-surface rounded-xl text-xs font-semibold text-secondary-text"
                      >
                        <div>
                          <span className="inline-block font-extrabold uppercase bg-white border border-border px-2 py-0.5 rounded text-[9px] text-foreground mb-1.5">
                            {addr.label}
                          </span>
                          <p className="font-bold text-foreground">{addr.addressLine1}</p>
                          <p>Landmark: {addr.landmark}</p>
                          <p className="mt-1">Phone: {addr.phone}</p>
                        </div>

                        <button
                          onClick={() => handleDeleteAddress(addr.id)}
                          className="text-slate-400 hover:text-red-500 p-2 cursor-pointer transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      <CustomerBottomNav />
    </div>
  );
}
