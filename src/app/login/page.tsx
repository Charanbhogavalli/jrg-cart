"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/context/ToastContext";
import { ShoppingCart, ArrowLeft } from "lucide-react";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile, loading } = useAuth();
  const { toast } = useToast();
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleGoogleSignIn = async () => {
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
      
      const finalDoc = await getDoc(userDocRef);
      if (finalDoc.exists()) {
        const data = finalDoc.data();
        toast("Google login successful!", "success");
        redirectByRole(data.role, data.status);
      }
    } catch (error: any) {
      if (error.code === "auth/popup-closed-by-user") {
        toast("Google login cancelled.", "info");
        return;
      }
      console.error("Google sign in error:", error);
      toast("Failed to sign in with Google", "error");
    } finally {
      setIsSubmitting(false);
    }
  };
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    // If user is already logged in, redirect them according to their role
    if (user && profile) {
      redirectByRole(profile.role, profile.status);
    }
  }, [user, profile]);

  useEffect(() => {
    const message = searchParams.get("message");
    if (message === "admin-access") {
      toast("Access Denied: Please sign in with an Admin account.", "error");
    } else if (message === "restaurant-access") {
      toast("Access Denied: Please sign in with a Restaurant Partner account.", "error");
    } else if (message === "grocery-access") {
      toast("Access Denied: Please sign in with a Grocery Partner account.", "error");
    } else if (message === "delivery-access") {
      toast("Access Denied: Please sign in with a Delivery Partner account.", "error");
    }
  }, [searchParams]);

  const redirectByRole = (role: string, status: string) => {
    if (status === "suspended") {
      toast("Your account has been suspended. Please contact support.", "error");
      return;
    }
    
    switch (role) {
      case "admin":
        router.push("/admin");
        break;
      case "restaurant":
        router.push("/merchant/restaurant");
        break;
      case "grocery":
        router.push("/merchant/grocery");
        break;
      case "delivery":
        router.push("/delivery");
        break;
      default:
        const redirectTo = searchParams.get("redirect") || "/";
        router.push(redirectTo);
        break;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError({});
    
    let errors: { email?: string; password?: string } = {};
    if (!email) errors.email = "Email is required";
    if (!password) errors.password = "Password is required";
    if (Object.keys(errors).length > 0) {
      setValidationError(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const uid = userCredential.user.uid;
      
      const userDocRef = doc(db, "users", uid);
      const userDoc = await getDoc(userDocRef);
      
      if (userDoc.exists()) {
        const data = userDoc.data();
        if (email === "charanbhogavalli04116@gmail.com" && data.role !== "admin") {
          await setDoc(userDocRef, { role: "admin" }, { merge: true });
          data.role = "admin";
          toast("Elevated account to Admin!", "success");
        }
        toast("Login successful!", "success");
        redirectByRole(data.role, data.status);
      } else {
        toast("User profile not found in database.", "error");
      }
    } catch (error: any) {
      console.error("Login error:", error);
      let errorMsg = "Failed to sign in. Please check your credentials.";
      if (error.code === "auth/user-not-found" || error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
        errorMsg = "Invalid email or password.";
      } else if (error.code === "auth/too-many-requests") {
        errorMsg = "Too many login attempts. Account temporarily locked.";
      }
      toast(errorMsg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-center py-12 sm:px-6 lg:px-8 bg-surface">
      <div className="sm:mx-auto sm:w-full sm:max-w-md flex flex-col items-center">
        <Link href="/" className="flex items-center gap-1 text-xs text-secondary-text hover:text-foreground font-bold self-start mb-6">
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </Link>

        <div className="flex items-center gap-2 text-primary font-heading font-bold text-3xl">
          <ShoppingCart className="h-8 w-8" />
          <span>JRG Cart</span>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-foreground font-heading">
          Sign in to your account
        </h2>
        <p className="mt-2 text-center text-sm text-secondary-text">
          Everything Local, Delivered Fast.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-card py-8 px-4 border border-border shadow-sm rounded-lg sm:px-10">
          <form className="space-y-6" onSubmit={handleLogin}>
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-foreground mb-1.5">
                Email address
              </label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={validationError.email}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-foreground mb-1.5">
                Password
              </label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={validationError.password}
              />
            </div>

            <div>
              <Button type="submit" className="w-full" isLoading={isSubmitting}>
                Sign In
              </Button>
            </div>
          </form>

          <div className="mt-4">
            <Button
              type="button"
              variant="outline"
              className="w-full flex items-center justify-center gap-2 cursor-pointer"
              onClick={handleGoogleSignIn}
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
              </svg>
              <span>Sign in with Google</span>
            </Button>
          </div>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="px-2 bg-card text-secondary-text">New to JRG Cart?</span>
              </div>
            </div>

            <div className="mt-6 text-center">
              <Link
                href="/register"
                className="font-semibold text-primary hover:text-primary/90 text-sm"
              >
                Create a new customer account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
