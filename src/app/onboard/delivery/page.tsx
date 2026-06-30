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
import { Truck, ArrowLeft } from "lucide-react";

export default function DeliveryOnboardPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [vehicleType, setVehicleType] = useState("Motorcycle");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const validateForm = () => {
    let tempErrors: { [key: string]: string } = {};

    if (!name) tempErrors.name = "Full name is required";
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
    if (!vehicleNumber) tempErrors.vehicleNumber = "Vehicle registration number is required";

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
        role: "delivery",
        status: "pending",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await setDoc(doc(db, "users", uid), userProfile);

      // 2. Create Delivery Profile Document
      const deliveryProfile = {
        id: uid,
        name,
        phone,
        vehicleType,
        vehicleNumber,
        status: "offline",
        currentOrderIndex: null,
        currentLocation: { lat: 17.0428, lng: 81.1873 },
        balance: 0,
        createdAt: new Date(),
      };
      await setDoc(doc(db, "delivery_profiles", uid), deliveryProfile);

      toast("Rider application submitted successfully!", "success");
      alert("Application submitted! The Super Admin will review and verify your delivery squad credentials within 24 hours.");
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
        
        <div className="flex items-center gap-2 text-blue-500 font-heading font-black text-3xl">
          <Truck className="h-8 w-8" />
          <span>JRG Riders</span>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-foreground font-heading">
          Join the Delivery Squad
        </h2>
        <p className="mt-2 text-center text-sm text-secondary-text">
          Onboard as a rider, fulfill deliveries, and earn competitive payouts.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-card py-8 px-4 border border-border shadow-sm rounded-lg sm:px-10">
          <form className="space-y-5" onSubmit={handleRegister}>
            <div>
              <label htmlFor="name" className="block text-sm font-semibold text-foreground mb-1">
                Full Name
              </label>
              <Input
                id="name"
                placeholder="e.g. Ramesh Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={errors.name}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="email" className="block text-sm font-semibold text-foreground mb-1">
                  Email address
                </label>
                <Input
                  id="email"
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
                type="password"
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
              />
            </div>

            <div className="border-t border-border pt-4 mt-4 space-y-4">
              <h3 className="text-xs font-bold text-blue-500 uppercase tracking-wider">Vehicle details</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="vehicleType" className="block text-sm font-semibold text-foreground mb-1">
                    Vehicle Type
                  </label>
                  <select
                    id="vehicleType"
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value)}
                    className="flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <option value="Motorcycle">Motorcycle / Scooty</option>
                    <option value="Bicycle">Bicycle</option>
                    <option value="Auto Rickshaw">Auto Rickshaw</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="vehicleNumber" className="block text-sm font-semibold text-foreground mb-1">
                    Plate Number
                  </label>
                  <Input
                    id="vehicleNumber"
                    placeholder="e.g. AP 37 XX XXXX"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    error={errors.vehicleNumber}
                  />
                </div>
              </div>
            </div>

            <div>
              <Button type="submit" className="w-full mt-2" isLoading={isSubmitting}>
                Onboard Rider Profile
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
