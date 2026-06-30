const admin = require('firebase-admin');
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
    console.log("Loaded environment credentials from .env.local");
  }
} catch (e) {
  console.error("Error reading environment config:", e.message);
}

const targetEmail = "charanbhogavalli04116@gmail.com";

const privateKey = process.env.FIREBASE_PRIVATE_KEY
  ? process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n')
  : undefined;

if (!process.env.FIREBASE_CLIENT_EMAIL || !privateKey || privateKey.includes("YOUR_PRIVATE_KEY_HERE")) {
  console.error("\n[ERROR] Missing or default Firebase Admin service account keys in .env.local.");
  console.error("Please paste your real Firebase private service key in .env.local to run server-side commands.");
  process.exit(1);
}

try {
  admin.initializeApp({
    credential: admin.credential.cert({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID || 'jrg-cart',
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      privateKey: privateKey,
    })
  });
} catch (error) {
  console.error("Failed to initialize Firebase Admin SDK:", error);
  process.exit(1);
}

const auth = admin.auth();
const db = admin.firestore();

async function upgradeUser() {
  try {
    console.log(`Checking accounts for: ${targetEmail}...`);
    const userRecord = await auth.getUserByEmail(targetEmail);
    const uid = userRecord.uid;
    console.log(`Found auth user. UID: ${uid}`);

    console.log(`Updating Firestore document path: users/${uid}...`);
    const userDocRef = db.collection('users').doc(uid);
    await userDocRef.set({
      role: 'admin',
      status: 'active',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });

    console.log(`\n[SUCCESS] User account (${targetEmail}) has been successfully upgraded to Super Admin!`);
  } catch (error) {
    if (error.code === 'auth/user-not-found') {
      console.error(`\n[ERROR] No account exists for: ${targetEmail}`);
      console.error("Please sign up first on the website (or log in via Google), then re-run this script to elevate your role.");
    } else {
      console.error("Database transaction error:", error.message);
    }
  }
}

upgradeUser();
