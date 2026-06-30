const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, where, getDocs, doc, updateDoc } = require('firebase/firestore');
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
const db = getFirestore(app);

const targetEmail = "charanbhogavalli04116@gmail.com";

async function run() {
  try {
    console.log(`Searching for Firestore document where email is: ${targetEmail}...`);
    const q = query(collection(db, "users"), where("email", "==", targetEmail));
    const querySnapshot = await getDocs(q);
    
    if (querySnapshot.empty) {
      console.log(`\n[ERROR] No document found in Firestore 'users' collection for email: ${targetEmail}`);
      console.log("Please make sure you have signed up/registered with this email on the website first so your profile document is created.");
      process.exit(1);
    }
    
    const docsList = [];
    querySnapshot.forEach((document) => {
      docsList.push({ id: document.id, ref: document.ref });
    });

    for (const docObj of docsList) {
      console.log(`Found user document. UID: ${docObj.id}`);
      console.log(`Upgrading role to 'admin'...`);
      await updateDoc(docObj.ref, {
        role: "admin",
        updatedAt: new Date()
      });
      console.log(`\n[SUCCESS] User ${targetEmail} upgraded to Admin!`);
    }
    process.exit(0);
  } catch (error) {
    console.error("Error:", error.message);
    if (error.message.includes("permission-denied") || error.code === "permission-denied") {
      console.error("\n[PERMISSION DENIED] Your Firestore security rules do not allow client-side updates to this document.");
      console.error("Please open your Firebase Console and change your document's 'role' to 'admin' manually.");
    }
    process.exit(1);
  }
}

run();
