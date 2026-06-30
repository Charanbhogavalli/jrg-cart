"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/context/ToastContext";
import { Utensils, ArrowLeft } from "lucide-react";

export default function RestaurantOnboardPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessAddress, setBusinessAddress] = useState("");
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const validateForm = () => {
    let tempErrors: { [key: string]: string } = {};

    if (!name) tempErrors.name = "Owner name is required";
    if (!email) {
      tempErrors.email = "Email is required";
    } else if (!/\S+@\S+\.\S+/.test(email)) {
      tempErrors.email = "Invalid email format";
    }
    if (!phone) {
      tempErrors.phone = "Phone number is required";
    } else if (!/^\d{10}$/.test(phone)) {
      tempErrors.phone = "Phone number must be exactly 10 digits";
    }
    if (!password) {
      tempErrors.password = "Password is required";
    } else if (password.length < 6) {
      tempErrors.password = "Password must be at least 6 characters";
    }
    if (!businessName) tempErrors.businessName = "Restaurant name is required";
    if (!businessAddress) tempErrors.businessAddress = "Restaurant address is required";

    setErrors(tempErrors);
    return Object.keys(tempErrors).length === 0;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;

      // 1. Create User Document
      const userProfile = {
        uid,
        email,
        displayName: name,
        phoneNumber: phone,
        role: "restaurant",
        status: "pending",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await setDoc(doc(db, "users", uid), userProfile);

      // 2. Create Merchant Document
      const slug = businessName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      const merchantProfile = {
        id: uid,
        name: businessName,
        slug,
        type: "restaurant",
        phone,
        address: businessAddress,
        location: { lat: 17.0428, lng: 81.1873 },
        rating: 0,
        reviewsCount: 0,
        image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=600",
        bannerImage: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1200",
        cuisineTypes: ["South Indian", "North Indian", "Fast Food"],
        minOrder: 0,
        deliveryTime: "30 mins",
        isOpen: true,
        status: "pending",
        createdAt: new Date(),
      };
      await setDoc(doc(db, "merchants", uid), merchantProfile);

      toast("Restaurant application submitted successfully!", "success");
      alert("Registration submitted! The Super Admin will review and verify your kitchen dashboard credentials within 24 hours.");
      router.push("/login");
    } catch (error: any) {
      console.error(error);
      let errorMsg = "Failed to register. Please check your inputs.";
      if (error.code === "auth/email-already-in-use") {
        errorMsg = "Email is already registered.";
      }
      toast(errorMsg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-surface">
      <div className="sm:mx-auto sm:w-full sm:max-w-md flex flex-col items-center">
        <Link href="/" className="flex items-center gap-1 text-xs text-secondary-text hover:text-foreground font-bold self-start mb-6">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </Link>
        
        <div className="flex items-center gap-2 text-primary font-heading font-black text-3xl">
          <Utensils className="h-8 w-8" />
          <span>JRG Kitchens</span>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-foreground font-heading">
          Restaurant Partner Onboarding
        </h2>
        <p className="mt-2 text-center text-sm text-secondary-text">
          List your kitchen on JRG Cart and reach thousands of local customers.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-card py-8 px-4 border border-border shadow-sm rounded-lg sm:px-10">
          <form className="space-y-5" onSubmit={handleRegister}>
            <div>
              <label htmlFor="name" className="block text-sm font-semibold text-foreground mb-1">
                Owner / Manager Name
              </label>
              <Input
                id="name"
                name="name"
                placeholder="e.g. Ramesh Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={errors.name}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="email" className="block text-sm font-semibold text-foreground mb-1">
                  Email ID
                </label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="ramesh@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={errors.email}
                />
              </div>

              <div>
                <label htmlFor="phone" className="block text-sm font-semibold text-foreground mb-1">
                  Phone Number
                </label>
                <Input
                  id="phone"
                  name="phone"
                  placeholder="10-digit number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  error={errors.phone}
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-foreground mb-1">
                Password
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
              />
            </div>

            <div className="border-t border-border pt-4 mt-4 space-y-4">
              <h3 className="text-xs font-bold text-primary uppercase tracking-wider">Restaurant Info</h3>
              
              <div>
                <label htmlFor="businessName" className="block text-sm font-semibold text-foreground mb-1">
                  Restaurant Name
                </label>
                <Input
                  id="businessName"
                  placeholder="e.g. Sri Rama Mess"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  error={errors.businessName}
                />
              </div>

              <div>
                <label htmlFor="businessAddress" className="block text-sm font-semibold text-foreground mb-1">
                  Restaurant Address (Jangareddygudem)
                </label>
                <Input
                  id="businessAddress"
                  placeholder="e.g. Bypass Road, Near Bus Stand"
                  value={businessAddress}
                  onChange={(e) => setBusinessAddress(e.target.value)}
                  error={errors.businessAddress}
                />
              </div>
            </div>

            <div>
              <Button type="submit" className="w-full mt-2" isLoading={isSubmitting}>
                Submit Application
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
