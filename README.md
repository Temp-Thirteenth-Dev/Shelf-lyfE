# Shelf-Lyfe — A Cozy Digital Bookshelf

Shelf-Lyfe is a warm, tactile digital bookshelf built with **Vite + React + TypeScript + Tailwind CSS + lucide-react**, designed to run **100% on the free Firebase Spark Plan** (no credit card or Firebase Storage required).

## Quick Start (Instant Local Demo Mode)

Shelf-Lyfe works immediately out of the box without any backend keys:

```bash
npm install
npm run dev
```

In **Local Demo Mode**, you get:
- **4 sample friend shelves** (Maya Lin as your editable shelf, plus Julian Vance, Sora Takahashi, and Clara Bennett in read-only friend view)
- **Sample books across all 3 spine types** (uploaded spine photo, fetched online, and custom designed)
- **Full `localStorage` persistence** (add, edit, hide/unhide, delete, and reset anytime)

---

## Connect a Free Firebase Spark Project (No Credit Card)

1. **Create a Firebase Project**
   - Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project on the **Spark (Free)** plan.
2. **Enable Authentication**
   - Open **Build → Authentication → Sign-in method**.
   - Enable **Google** and **Email/Password**.
3. **Create Cloud Firestore**
   - Open **Build → Firestore Database → Create database** (choose production mode).
   - Copy the rules from [`firestore.rules`](./firestore.rules) into the **Rules** tab and publish them.
   - *(Note: Uploaded spine photos are cropped and compressed client-side to ~15–30 KB WebP data URLs at ~120×550px, so they live directly inside Firestore without needing Firebase Storage / Blaze.)*
4. **Add Your Web App Keys**
   - In **Project Settings → Your apps → Web (`</>`)**, copy your config values.
   - Copy `.env.example` to `.env.local` and fill in your keys:

```env
VITE_FIREBASE_API_KEY=your-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
VITE_FIREBASE_APP_ID=your-app-id
```

Restart `npm run dev` — Shelf-Lyfe will automatically switch from Local Demo Mode to live Firebase Auth + Cloud Firestore sync!

---

## Deploy to Firebase Hosting (Free)

```bash
npm install -g firebase-tools
firebase login
firebase init hosting   # select your project, set public directory to "dist", configure as SPA (Yes)
npm run build
firebase deploy --only hosting
```
