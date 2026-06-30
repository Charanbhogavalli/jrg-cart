"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Badge } from "@/components/ui/Badge";
import { collection, query, where, onSnapshot, doc, updateDoc, addDoc, getDocs } from "firebase/firestore";
import { db, storage } from "@/lib/firebase";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { formatCurrency, formatDate, getStatusColor } from "@/lib/utils";
import { useToast } from "@/context/ToastContext";
import { Utensils, Clock, LayoutDashboard, ShoppingBag, Plus, Settings, Power, Star, LogOut, Check } from "lucide-react";

interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  category: string;
  image: string;
  isVeg: boolean;
  inStock: boolean;
}

interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: { addressLine1: string; landmark: string };
  items: { name: string; quantity: number }[];
  total: number;
  orderStatus: string;
  placedAt: any;
}

export default function RestaurantDashboard() {
  const router = useRouter();
  const { user, profile, logout } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState<"orders" | "menu" | "settings">("orders");
  
  // States
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [isOpen, setIsOpen] = useState(true);

  // Add Product form states
  const [showAddForm, setShowAddForm] = useState(false);
  const [prodName, setProdName] = useState("");
  const [prodPrice, setProdPrice] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodCat, setProdCat] = useState("Main Course");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodIsVeg, setProdIsVeg] = useState(true);
  const [addingProduct, setAddingProduct] = useState(false);

  useEffect(() => {
    if (!user || profile?.role !== "restaurant") {
      router.push("/login?message=restaurant-access");
      return;
    }

    // Set opening state
    const fetchSettings = async () => {
      try {
        const docSnap = await getDocs(query(collection(db, "merchants"), where("id", "==", user.uid)));
        if (!docSnap.empty) {
          setIsOpen(docSnap.docs[0].data().isOpen);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchSettings();

    // 1. Listen to active orders
    const qOrders = query(
      collection(db, "orders"),
      where("merchantId", "==", user.uid)
    );
    const unsubscribeOrders = onSnapshot(qOrders, (snapshot) => {
      const fetched: Order[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as Order);
      });
      // Sort orders: placed at descending, filter out completed/cancelled in summary or show them sorted
      fetched.sort((a, b) => b.placedAt?.seconds - a.placedAt?.seconds);
      setOrders(fetched);
      setLoadingOrders(false);
    });

    // 2. Listen to menu items
    const qProducts = query(
      collection(db, "products"),
      where("merchantId", "==", user.uid),
      where("status", "==", "active")
    );
    const unsubscribeProducts = onSnapshot(qProducts, (snapshot) => {
      const fetched: Product[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as Product);
      });
      setProducts(fetched);
      setLoadingProducts(false);
    });

    return () => {
      unsubscribeOrders();
      unsubscribeProducts();
    };
  }, [user, profile, router]);

  const handleUpdateStatus = async (orderId: string, nextStatus: string) => {
    try {
      await updateDoc(doc(db, "orders", orderId), {
        orderStatus: nextStatus,
        updatedAt: new Date(),
      });
      toast(`Order updated to: ${nextStatus}`, "success");
      
      // Save log audit
      await addDoc(collection(db, "audit_logs"), {
        userId: user!.uid,
        userRole: "restaurant",
        action: "update_order_status",
        details: `Updated order ${orderId} status to ${nextStatus}`,
        timestamp: new Date(),
      });
    } catch (err) {
      console.error(err);
      toast("Failed to update status", "error");
    }
  };

  const handleToggleStock = async (productId: string, currentStock: boolean) => {
    try {
      await updateDoc(doc(db, "products", productId), {
        inStock: !currentStock,
        updatedAt: new Date(),
      });
      toast("Product stock toggled", "success");
    } catch (err) {
      console.error(err);
      toast("Failed to toggle stock", "error");
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName || !prodPrice) {
      toast("Name and Price are required", "error");
      return;
    }

    setAddingProduct(true);
    try {
      let imageUrl = "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=300"; // default fallback
      if (imageFile) {
        try {
          const storageRef = ref(storage, `merchants/${user!.uid}/products/${Date.now()}-${imageFile.name}`);
          const snapshot = await uploadBytes(storageRef, imageFile);
          imageUrl = await getDownloadURL(snapshot.ref);
        } catch (storageError) {
          console.error("Storage upload failed, using default fallback image:", storageError);
          toast("Storage upload failed, using default image instead.", "warning");
        }
      }

      const slug = prodName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      
      if (editingProduct) {
        await updateDoc(doc(db, "products", editingProduct.id), {
          name: prodName,
          slug,
          description: prodDesc,
          price: parseFloat(prodPrice),
          image: imageUrl,
          isVeg: prodIsVeg,
          category: prodCat,
          updatedAt: new Date(),
        });
        toast("Product updated successfully!", "success");
      } else {
        await addDoc(collection(db, "products"), {
          merchantId: user!.uid,
          name: prodName,
          slug,
          description: prodDesc,
          price: parseFloat(prodPrice),
          discountedPrice: 0,
          image: imageUrl,
          isVeg: prodIsVeg,
          category: prodCat,
          inStock: true,
          inventoryCount: 99,
          preparationTime: 20,
          status: "active",
          createdAt: new Date(),
        });
        toast("Product added to menu!", "success");
      }
      
      // Reset form
      setShowAddForm(false);
      setEditingProduct(null);
      setProdName("");
      setProdPrice("");
      setProdDesc("");
      setImageFile(null);
    } catch (err) {
      console.error(err);
      toast("Failed to add product", "error");
    } finally {
      setAddingProduct(false);
    }
  };

  const handleStartEdit = (product: Product) => {
    setEditingProduct(product);
    setProdName(product.name);
    setProdPrice(product.price.toString());
    setProdDesc(product.description);
    setProdCat(product.category);
    setProdIsVeg(product.isVeg);
    setShowAddForm(true);
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!confirm("Are you sure you want to remove this item from your menu?")) return;
    try {
      await updateDoc(doc(db, "products", productId), {
        status: "inactive",
        updatedAt: new Date(),
      });
      toast("Food item removed from menu", "info");
    } catch (err) {
      console.error("Delete error:", err);
      toast("Failed to delete product", "error");
    }
  };

  const handleToggleOpen = async () => {
    try {
      const nextOpenState = !isOpen;
      await updateDoc(doc(db, "merchants", user!.uid), {
        isOpen: nextOpenState,
      });
      setIsOpen(nextOpenState);
      toast(nextOpenState ? "Store is now Online" : "Store is now Offline", "info");
    } catch (err) {
      console.error(err);
      toast("Failed to toggle status", "error");
    }
  };

  if (!user || profile?.role !== "restaurant") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-primary"></div>
      </div>
    );
  }

  const activeOrders = orders.filter((o) => o.orderStatus !== "delivered" && o.orderStatus !== "cancelled");
  const pastOrders = orders.filter((o) => o.orderStatus === "delivered" || o.orderStatus === "cancelled");

  return (
    <div className="min-h-screen bg-surface flex flex-col md:flex-row">
      
      {/* Sidebar navigation */}
      <aside className="w-full md:w-64 bg-slate-900 text-white flex-shrink-0 flex flex-col justify-between p-6">
        <div className="space-y-8">
          <div className="flex items-center gap-2 text-primary font-heading font-black text-2xl">
            <Utensils className="h-6 w-6" />
            <span>JRG Cart</span>
          </div>

          <div className="space-y-1.5">
            <button
              onClick={() => setActiveTab("orders")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "orders" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Live Orders</span>
              {activeOrders.length > 0 && (
                <span className="ml-auto bg-red-500 text-white text-[9px] h-5 w-5 rounded-full flex items-center justify-center">
                  {activeOrders.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab("menu")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "menu" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Menu Manager</span>
            </button>

            <button
              onClick={() => setActiveTab("settings")}
              className={`flex items-center gap-3 w-full px-4 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                activeTab === "settings" ? "bg-primary text-white" : "text-slate-400 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Settings className="h-4 w-4" />
              <span>Store Settings</span>
            </button>
          </div>
        </div>

        <div className="border-t border-slate-800 pt-6 mt-8 space-y-4">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-slate-400">Merchant Status</span>
            <button
              onClick={handleToggleOpen}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-[10px] uppercase tracking-wider cursor-pointer ${
                isOpen ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"
              }`}
            >
              <Power className="h-3 w-3" />
              <span>{isOpen ? "Online" : "Offline"}</span>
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

      {/* Main viewport */}
      <main className="flex-grow p-6 sm:p-10 overflow-y-auto">
        
        {/* Header summary */}
        <div className="flex justify-between items-center mb-8 border-b border-border pb-6">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-secondary-text">Restaurant Hub</span>
            <h1 className="font-heading text-2xl font-black text-foreground mt-1">
              Welcome, {profile.displayName}
            </h1>
          </div>
        </div>

        {/* Tab 1: Live Orders */}
        {activeTab === "orders" && (
          <div className="space-y-8">
            <div>
              <h2 className="font-heading text-lg font-bold text-foreground mb-4">Active Orders ({activeOrders.length})</h2>
              {loadingOrders ? (
                <div className="h-20 bg-white rounded-xl animate-pulse"></div>
              ) : activeOrders.length === 0 ? (
                <Card className="p-8 text-center text-secondary-text italic text-xs">No active orders right now.</Card>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {activeOrders.map((order) => (
                    <Card key={order.id} className="border-l-4 border-l-primary">
                      <CardContent className="p-5 space-y-4">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <span className="font-heading font-extrabold text-sm text-foreground">
                              Order ID: #{order.id.slice(0, 8)}
                            </span>
                            <p className="text-[10px] text-secondary-text mt-0.5">{formatDate(order.placedAt)}</p>
                          </div>
                          <Badge variant="outline" className={`font-bold uppercase tracking-wider ${getStatusColor(order.orderStatus)}`}>
                            {order.orderStatus}
                          </Badge>
                        </div>

                        {/* Customer & Items */}
                        <div className="text-xs font-semibold space-y-2 pt-2 border-t border-border">
                          <p className="text-foreground">
                            Customer: <span className="font-bold">{order.customerName}</span> ({order.customerPhone})
                          </p>
                          <p className="text-secondary-text">
                            Address: {order.deliveryAddress.addressLine1}, {order.deliveryAddress.landmark}
                          </p>

                          <div className="bg-slate-50 dark:bg-slate-900 p-3 rounded-lg space-y-1.5 mt-2">
                            {order.items.map((i, idx) => (
                              <div key={idx} className="flex justify-between">
                                <span className="text-foreground">{i.name} x{i.quantity}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex justify-between items-center pt-4 border-t border-border">
                          <span className="text-sm font-black text-primary font-sans">{formatCurrency(order.total)}</span>
                          
                          <div className="flex gap-2">
                            {order.orderStatus === "placed" && (
                              <Button size="sm" className="h-9 text-xs" onClick={() => handleUpdateStatus(order.id, "accepted")}>
                                Accept Order
                              </Button>
                            )}
                            {order.orderStatus === "accepted" && (
                              <Button size="sm" className="h-9 text-xs" onClick={() => handleUpdateStatus(order.id, "preparing")}>
                                Start Preparing
                              </Button>
                            )}
                            {order.orderStatus === "preparing" && (
                              <Button size="sm" className="h-9 text-xs" onClick={() => handleUpdateStatus(order.id, "ready")}>
                                Mark Ready / Pack
                              </Button>
                            )}
                            {order.orderStatus === "ready" && (
                              <span className="text-[10px] font-bold text-secondary-text uppercase border border-border px-3 py-1.5 rounded-lg">
                                Awaiting Rider Pickup
                              </span>
                            )}
                            {order.orderStatus === "picked_up" && (
                              <span className="text-[10px] font-bold text-primary uppercase border border-primary/20 bg-primary/5 px-3 py-1.5 rounded-lg">
                                Dispatched with Rider
                              </span>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Past orders */}
            <div>
              <h2 className="font-heading text-lg font-bold text-foreground mb-4">Past Orders</h2>
              {pastOrders.length === 0 ? (
                <p className="text-xs text-secondary-text italic">No past orders in log.</p>
              ) : (
                <div className="bg-white border border-border rounded-xl shadow-sm overflow-hidden">
                  <table className="min-w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900 border-b border-border text-[10px] font-bold uppercase tracking-wider text-secondary-text">
                      <tr>
                        <th className="p-4">Order ID</th>
                        <th className="p-4">Customer</th>
                        <th className="p-4">Date</th>
                        <th className="p-4">Total</th>
                        <th className="p-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {pastOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-4 font-bold">#{o.id.slice(0, 8)}</td>
                          <td className="p-4">{o.customerName}</td>
                          <td className="p-4">{formatDate(o.placedAt)}</td>
                          <td className="p-4 font-sans font-bold">{formatCurrency(o.total)}</td>
                          <td className="p-4">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${getStatusColor(o.orderStatus)}`}>
                              {o.orderStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Menu Manager */}
        {activeTab === "menu" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="font-heading text-lg font-bold text-foreground">Menu List ({products.length})</h2>
              <Button
                size="sm"
                onClick={() => {
                  if (showAddForm) {
                    setEditingProduct(null);
                    setProdName("");
                    setProdPrice("");
                    setProdDesc("");
                    setImageFile(null);
                  }
                  setShowAddForm(!showAddForm);
                }}
                className="flex items-center gap-2"
              >
                <Plus className="h-4 w-4" />
                <span>{showAddForm ? "Cancel" : "Add Food Item"}</span>
              </Button>
            </div>

            {/* Add product form */}
            {showAddForm && (
              <Card>
                <CardContent className="p-6">
                  <h3 className="font-heading font-bold text-sm text-foreground mb-4">
                    {editingProduct ? "Edit Food Item details" : "Add New Food Item"}
                  </h3>
                  <form onSubmit={handleAddProduct} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Item Name</label>
                      <Input
                        placeholder="e.g. Special Chicken Biryani"
                        value={prodName}
                        onChange={(e) => setProdName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Price (₹)</label>
                      <Input
                        type="number"
                        placeholder="e.g. 220"
                        value={prodPrice}
                        onChange={(e) => setProdPrice(e.target.value)}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-secondary-text mb-1">Description</label>
                      <Input
                        placeholder="e.g. Fragrant long-grain basmati rice cooked with tender chicken pieces and spices."
                        value={prodDesc}
                        onChange={(e) => setProdDesc(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Category</label>
                      <select
                        value={prodCat}
                        onChange={(e) => setProdCat(e.target.value)}
                        className="flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="Starters">Starters</option>
                        <option value="Main Course">Main Course</option>
                        <option value="Rice & Biryani">Rice & Biryani</option>
                        <option value="Roti & Breads">Roti & Breads</option>
                        <option value="Desserts">Desserts</option>
                        <option value="Drinks">Drinks</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-secondary-text mb-1">Food Type</label>
                      <div className="flex gap-4 mt-2.5">
                        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                          <input
                            type="radio"
                            checked={prodIsVeg === true}
                            onChange={() => setProdIsVeg(true)}
                          />
                          <span className="text-green-600 font-bold border border-green-200 px-2 py-0.5 rounded bg-green-50">Veg</span>
                        </label>
                        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                          <input
                            type="radio"
                            checked={prodIsVeg === false}
                            onChange={() => setProdIsVeg(false)}
                          />
                          <span className="text-red-600 font-bold border border-red-200 px-2 py-0.5 rounded bg-red-50">Non-Veg</span>
                        </label>
                      </div>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold text-secondary-text mb-1">Upload Item Image</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          if (e.target.files && e.target.files[0]) {
                            setImageFile(e.target.files[0]);
                          }
                        }}
                        className="flex h-11 w-full rounded-lg border border-input bg-background px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>

                    <div className="md:col-span-2 pt-2">
                      <Button type="submit" className="w-full" isLoading={addingProduct}>
                        {editingProduct ? "Update Food Item" : "Submit Food Item"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {loadingProducts ? (
              <div className="h-20 bg-white rounded-xl animate-pulse"></div>
            ) : products.length === 0 ? (
              <Card className="p-8 text-center text-secondary-text italic text-xs">No food items added yet.</Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {products.map((product) => (
                  <Card key={product.id}>
                    <CardContent className="p-4 flex gap-4 items-center">
                      <div className="h-16 w-16 rounded-lg overflow-hidden bg-slate-100 flex-shrink-0">
                        <img src={product.image} alt={product.name} className="object-cover w-full h-full" />
                      </div>
                      
                      <div className="flex-grow">
                        <div className="flex items-center gap-1.5">
                          <span className={`h-3.5 w-3.5 border flex items-center justify-center rounded-sm text-[8px] font-bold ${
                            product.isVeg ? "border-green-600 text-green-600" : "border-red-600 text-red-600"
                          }`}>
                            {product.isVeg ? "●" : "▲"}
                          </span>
                          <h4 className="font-heading font-extrabold text-sm text-foreground line-clamp-1">{product.name}</h4>
                        </div>
                        <p className="text-[10px] text-secondary-text line-clamp-1 mt-0.5">{product.description}</p>
                        <p className="text-xs font-black text-primary font-sans mt-1.5">{formatCurrency(product.price)}</p>
                      </div>

                      <div className="flex-shrink-0 flex flex-col gap-2">
                        <button
                          onClick={() => handleToggleStock(product.id, product.inStock)}
                          className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer border ${
                            product.inStock
                              ? "bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
                              : "bg-red-50 border-red-200 text-red-700 hover:bg-red-100"
                          }`}
                        >
                          {product.inStock ? "In Stock" : "Out"}
                        </button>
                        
                        <div className="flex gap-1 justify-end">
                          <button
                            onClick={() => handleStartEdit(product)}
                            className="bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 px-2 py-1 rounded text-[10px] font-bold cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(product.id)}
                            className="bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 px-2 py-1 rounded text-[10px] font-bold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Store settings */}
        {activeTab === "settings" && (
          <Card className="max-w-md">
            <CardContent className="p-6 space-y-4">
              <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-secondary-text pb-2 border-b border-border">
                Store Configurations
              </h3>

              <div className="space-y-4 text-xs font-semibold text-secondary-text">
                <div className="flex justify-between items-center">
                  <span>Store Name</span>
                  <span className="text-foreground font-bold">{profile.displayName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Store Role Account</span>
                  <Badge variant="outline" className="capitalize">{profile.role}</Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span>Email ID</span>
                  <span className="text-foreground">{profile.email}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span>Phone Number</span>
                  <span className="text-foreground">{profile.phoneNumber}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
