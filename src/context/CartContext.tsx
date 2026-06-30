"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useToast } from "@/context/ToastContext";

export interface CartItem {
  id: string; // Product ID
  name: string;
  price: number;
  quantity: number;
  image?: string;
  isVeg?: boolean;
}

export interface CartMerchant {
  id: string;
  name: string;
  type: "restaurant" | "grocery";
  address: string;
  location?: { lat: number; lng: number };
}

interface CartContextType {
  items: CartItem[];
  merchant: CartMerchant | null;
  addToCart: (item: Omit<CartItem, "quantity">, merchantInfo: CartMerchant) => void;
  removeFromCart: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  clearCart: () => void;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
}

const CartContext = createContext<CartContextType>({
  items: [],
  merchant: null,
  addToCart: () => {},
  removeFromCart: () => {},
  updateQuantity: () => {},
  clearCart: () => {},
  subtotal: 0,
  deliveryFee: 0,
  tax: 0,
  total: 0,
});

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [merchant, setMerchant] = useState<CartMerchant | null>(null);
  const { toast } = useToast();

  // Load cart from local storage on mount
  useEffect(() => {
    const savedCart = localStorage.getItem("jrg_cart_items");
    const savedMerchant = localStorage.getItem("jrg_cart_merchant");
    if (savedCart) {
      try {
        setItems(JSON.parse(savedCart));
      } catch (e) {
        console.error("Failed to parse cart items:", e);
      }
    }
    if (savedMerchant) {
      try {
        setMerchant(JSON.parse(savedMerchant));
      } catch (e) {
        console.error("Failed to parse cart merchant:", e);
      }
    }
  }, []);

  // Save cart to local storage whenever it changes
  const saveCartToStorage = (newItems: CartItem[], newMerchant: CartMerchant | null) => {
    localStorage.setItem("jrg_cart_items", JSON.stringify(newItems));
    if (newMerchant) {
      localStorage.setItem("jrg_cart_merchant", JSON.stringify(newMerchant));
    } else {
      localStorage.removeItem("jrg_cart_merchant");
    }
  };

  const addToCart = (item: Omit<CartItem, "quantity">, merchantInfo: CartMerchant) => {
    // Check if item is from a different merchant
    if (merchant && merchant.id !== merchantInfo.id) {
      // Warn and prompt to clear
      const confirmClear = window.confirm(
        `Your cart contains items from ${merchant.name}. Do you want to discard those items and add items from ${merchantInfo.name}?`
      );
      if (!confirmClear) return;
      
      const newItems = [{ ...item, quantity: 1 }];
      setItems(newItems);
      setMerchant(merchantInfo);
      saveCartToStorage(newItems, merchantInfo);
      toast(`Started a new cart at ${merchantInfo.name}`, "success");
      return;
    }

    let newItems = [...items];
    const existingIndex = items.findIndex((i) => i.id === item.id);

    if (existingIndex > -1) {
      newItems[existingIndex].quantity += 1;
    } else {
      newItems.push({ ...item, quantity: 1 });
    }

    if (!merchant) {
      setMerchant(merchantInfo);
    }
    setItems(newItems);
    saveCartToStorage(newItems, merchant || merchantInfo);
    toast(`Added ${item.name} to cart`, "success");
  };

  const removeFromCart = (itemId: string) => {
    const newItems = items.filter((i) => i.id !== itemId);
    setItems(newItems);
    
    let newMerchant = merchant;
    if (newItems.length === 0) {
      newMerchant = null;
      setMerchant(null);
    }
    saveCartToStorage(newItems, newMerchant);
    toast("Item removed from cart", "info");
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(itemId);
      return;
    }

    const newItems = items.map((i) => (i.id === itemId ? { ...i, quantity } : i));
    setItems(newItems);
    saveCartToStorage(newItems, merchant);
  };

  const clearCart = () => {
    setItems([]);
    setMerchant(null);
    localStorage.removeItem("jrg_cart_items");
    localStorage.removeItem("jrg_cart_merchant");
  };

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  
  // Hyperlocal parameters: delivery fee is ₹30 if subtotal < ₹500, else free delivery
  const deliveryFee = items.length > 0 ? (subtotal >= 500 ? 0 : 30) : 0;
  
  // 5% GST tax for restaurants, 2% for grocery
  const taxRate = merchant?.type === "restaurant" ? 0.05 : 0.02;
  const tax = Math.round(subtotal * taxRate * 100) / 100;
  
  const total = subtotal + deliveryFee + tax;

  return (
    <CartContext.Provider
      value={{
        items,
        merchant,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        subtotal,
        deliveryFee,
        tax,
        total,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
