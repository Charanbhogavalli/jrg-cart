const { initializeApp } = require('firebase/app');
const { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } = require('firebase/auth');
const { getFirestore, doc, setDoc, collection, addDoc, getDocs, query, where } = require('firebase/firestore');
const fs = require('fs');
const path = require('path');

// Load environment variables manually from .env.local
try {
  const envPath = path.join(__dirname, '../.env.local');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach(line => {
      const parts = line.split('=');
      if (parts.length >= 2 && !line.startsWith('#')) {
        const key = parts[0].trim();
        let val = parts.slice(1).join('=').trim();
        if (val.startsWith('"') && val.endsWith('"')) {
          val = val.substring(1, val.length - 1);
        }
        process.env[key] = val;
      }
    });
    console.log("Loaded client config from .env.local");
  }
} catch (e) {
  console.error("Error reading environment config:", e.message);
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Demo Data Configurations
const demoRestaurant = {
  email: "demo.tajmahal@jrgcart.com",
  password: "demoPassword123",
  name: "Taj Mahal Restaurant",
  slug: "taj-mahal-restaurant",
  type: "restaurant",
  phone: "9876543210",
  address: "Bypass Road, Near Bus Stand, Jangareddygudem",
  image: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=600",
  bannerImage: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&q=80&w=1200",
  cuisineTypes: ["Biryani", "North Indian", "South Indian"],
  products: [
    {
      name: "Special Chicken Biryani",
      price: 220,
      description: "Fragrant basmati rice layered with spiced chicken, herbs, and saffron.",
      category: "Rice & Biryani",
      isVeg: false
    },
    {
      name: "Paneer Butter Masala",
      price: 160,
      description: "Soft cottage cheese cubes cooked in a rich, creamy tomato gravy.",
      category: "Main Course",
      isVeg: true
    },
    {
      name: "Garlic Butter Naan",
      price: 45,
      description: "Leavened flatbread cooked in a tandoor oven, brushed with garlic butter.",
      category: "Roti & Breads",
      isVeg: true
    }
  ]
};

const demoGrocery = {
  email: "demo.heritage@jrgcart.com",
  password: "demoPassword123",
  name: "Heritage Fresh Mart",
  slug: "heritage-fresh-mart",
  type: "grocery",
  phone: "9876543211",
  address: "Eluru Road, Opp. SBI Bank, Jangareddygudem",
  image: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=600",
  bannerImage: "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&q=80&w=1200",
  categories: ["Fruits & Vegetables", "Dairy & Bakery", "Daily Essentials"],
  products: [
    {
      name: "Farm Fresh Tomatoes (1kg)",
      price: 40,
      description: "Freshly harvested organic red tomatoes from local farms.",
      category: "Fruits & Vegetables"
    },
    {
      name: "Organic Bananas (1 Dozen)",
      price: 60,
      description: "Fresh local bananas, rich in potassium and energy.",
      category: "Fruits & Vegetables"
    },
    {
      name: "Fresh Milk Packet (500ml)",
      price: 30,
      description: "Pasteurized full cream fresh cow milk.",
      category: "Dairy & Bakery"
    }
  ]
};

async function getOrRegisterUser(email, password, displayName, role) {
  let user;
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    user = userCredential.user;
    console.log(`Registered new user account: ${email} (${user.uid})`);
  } catch (authError) {
    if (authError.code === 'auth/email-already-in-use') {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      user = userCredential.user;
      console.log(`Logged into existing account: ${email} (${user.uid})`);
    } else {
      throw authError;
    }
  }

  // Create User document in Firestore
  const userRef = doc(db, "users", user.uid);
  await setDoc(userRef, {
    uid: user.uid,
    email,
    displayName,
    phoneNumber: "9876543210",
    role,
    status: "active",
    createdAt: new Date(),
    updatedAt: new Date()
  }, { merge: true });

  return user.uid;
}

async function seedMerchant(demoData) {
  console.log(`\n--- Seeding ${demoData.name} (${demoData.type}) ---`);
  
  const uid = await getOrRegisterUser(demoData.email, demoData.password, demoData.name, demoData.type);
  
  // Create Merchant document
  const merchantRef = doc(db, "merchants", uid);
  const merchantDoc = {
    id: uid,
    name: demoData.name,
    slug: demoData.slug,
    type: demoData.type,
    phone: demoData.phone,
    address: demoData.address,
    location: { lat: 17.0428, lng: 81.1873 },
    rating: 4.5,
    reviewsCount: 24,
    image: demoData.image,
    bannerImage: demoData.bannerImage,
    minOrder: 0,
    deliveryTime: demoData.type === "restaurant" ? "30 mins" : "20 mins",
    isOpen: true,
    status: "active", // Pre-approved for the demo
    createdAt: new Date()
  };

  if (demoData.type === "restaurant") {
    merchantDoc.cuisineTypes = demoData.cuisineTypes;
  } else {
    merchantDoc.categories = demoData.categories;
  }

  await setDoc(merchantRef, merchantDoc, { merge: true });
  console.log(`Merchant document written for ${demoData.name}`);

  // Seed Products
  console.log(`Seeding catalog items...`);
  
  // Clean old products to avoid duplicates in this demo
  const oldProductsQ = query(collection(db, "products"), where("merchantId", "==", uid));
  const oldProductsSnap = await getDocs(oldProductsQ);
  
  for (const productData of demoData.products) {
    const slug = productData.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    
    // Check if product already exists
    let existingProdRef = null;
    oldProductsSnap.forEach(docSnap => {
      if (docSnap.data().slug === slug) {
        existingProdRef = docSnap.ref;
      }
    });

    const newProduct = {
      merchantId: uid,
      name: productData.name,
      slug,
      description: productData.description,
      price: productData.price,
      discountedPrice: 0,
      image: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&q=80&w=300",
      category: productData.category,
      inStock: true,
      inventoryCount: 99,
      preparationTime: demoData.type === "restaurant" ? 20 : 5,
      status: "active",
      createdAt: new Date()
    };

    if (demoData.type === "restaurant") {
      newProduct.isVeg = productData.isVeg;
    }

    if (existingProdRef) {
      await setDoc(existingProdRef, newProduct, { merge: true });
      console.log(`Updated product: ${productData.name}`);
    } else {
      await addDoc(collection(db, "products"), newProduct);
      console.log(`Added new product: ${productData.name}`);
    }
  }
}

async function runSeed() {
  try {
    await seedMerchant(demoRestaurant);
    await seedMerchant(demoGrocery);
    console.log("\n[SUCCESS] Demo database seeded successfully!");
    process.exit(0);
  } catch (error) {
    console.error("\n[ERROR] Failed to seed demo data:", error.message);
    if (error.code === 'permission-denied' || error.message.includes('permission-denied')) {
      console.error("\n[REASON] Access Denied: Make sure your Firestore Security Rules are published in the console.");
    }
    process.exit(1);
  }
}

runSeed();
