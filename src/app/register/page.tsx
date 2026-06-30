"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createUserWithEmailAndPassword, signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/context/ToastContext";
import { ShoppingCart } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [name, setName] = useState("");

  const handleGoogleSignUp = async () => {
    const provider = new GoogleAuthProvider();
    setIsSubmitting(true);
    try {
      const result = await signInWithPopup(auth, provider);
      const user = result.user;
      
      const userDocRef = doc(db, "users", user.uid);
      const userDoc = await getDoc(userDocRef);
      
      if (!userDoc.exists()) {
        const isTargetAdmin = user.email === "charanbhogavalli04116@gmail.com";
        const userProfile = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || "Customer",
          phoneNumber: user.phoneNumber || "",
          role: isTargetAdmin ? "admin" : "customer",
          status: "active",
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        await setDoc(userDocRef, userProfile);
        toast(isTargetAdmin ? "Profile registered successfully as Admin!" : "Profile registered successfully with Google!", "success");
      } else {
        const data = userDoc.data();
        if (user.email === "charanbhogavalli04116@gmail.com" && data.role !== "admin") {
          await setDoc(userDocRef, { role: "admin" }, { merge: true });
        }
      }
      
      router.push("/");
    } catch (error: any) {
      if (error.code === "auth/popup-closed-by-user") {
        toast("Google signup cancelled.", "info");
        return;
      }
      console.error("Google sign up error:", error);
      toast("Failed to sign in with Google", "error");
    } finally {
      setIsSubmitting(false);
    }
  };
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const validateForm = () => {
    let tempErrors: { [key: string]: string } = {};

    if (!name) tempErrors.name = "Name is required";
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

      // Create customer profile in Firestore
      const isTargetAdmin = email === "charanbhogavalli04116@gmail.com";
      const userProfile = {
        uid,
        email,
        displayName: name,
        phoneNumber: phone,
        role: isTargetAdmin ? "admin" : "customer",
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await setDoc(doc(db, "users", uid), userProfile);
      toast("Account registered successfully!", "success");
      
      router.push("/");
    } catch (error: any) {
      console.error("Registration error:", error);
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
        <div className="flex items-center gap-2 text-primary font-heading font-bold text-3xl">
          <ShoppingCart className="h-8 w-8" />
          <span>JRG Cart</span>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-foreground font-heading">
          Create Customer Account
        </h2>
        <p className="mt-2 text-center text-sm text-secondary-text">
          Join JRG Cart and get items delivered fast.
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
                name="name"
                type="text"
                placeholder="Rajesh Kumar"
                value={name}
                onChange={(e) => setName(e.target.value)}
                error={errors.name}
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-foreground mb-1">
                Email address
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="name@email.com"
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
                type="tel"
                placeholder="10-digit number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={errors.phone}
              />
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

            <div>
              <Button type="submit" className="w-full mt-2 font-bold" isLoading={isSubmitting}>
                Register
              </Button>
            </div>
          </form>

          <div className="mt-4">
            <Button
              type="button"
              variant="outline"
              className="w-full flex items-center justify-center gap-2 cursor-pointer"
              onClick={handleGoogleSignUp}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              <span>Sign up with Google</span>
            </Button>
          </div>

          <div className="mt-6 text-center border-t border-border pt-6">
            <p className="text-sm text-secondary-text">
              Already have an account?{" "}
              <Link href="/login" className="font-semibold text-primary hover:text-primary/90">
                Log in here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
