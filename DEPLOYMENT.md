# Website & Android APK Deployment Guide

This repository runs as both:
1. **Production Website** (single Express + React web server + installable PWA)
2. **Android APK** (Capacitor Android app in `client/android/`, built automatically via GitHub Actions)

---

## 1. Deploy the Website (Render / Railway / VPS)

Deploy the repository root (`C:\Projects\Vishnu`) as a single Node.js Web Service:

- **Build Command:** `npm run build`
- **Start Command:** `npm start`
- **Required Environment Variables (`server/`):**
  - `NODE_ENV=production`
  - `PORT=5000` (or platform-assigned port)
  - `CLIENT_URL=https://your-live-domain.com`
  - `MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/agency_manager?...`
  - `SESSION_SECRET=<long-random-secret>`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAME_SITE=none` *(required so the Capacitor APK can send authenticated session cookies to your HTTPS backend)*
  - **Optional Google OAuth (for Website login):**
    - `GOOGLE_CLIENT_ID=...`
    - `GOOGLE_CLIENT_SECRET=...`
    - `GOOGLE_CALLBACK_URL=https://your-live-domain.com/auth/google/callback`
    - Add `https://your-live-domain.com` (Authorized JavaScript origin) and `https://your-live-domain.com/auth/google/callback` (Authorized redirect URI) in Google Cloud Console.

Once deployed, open `https://your-live-domain.com` in any browser. Android Chrome and desktop browsers also support installing it directly as a PWA (`Add to Home Screen` / `Install App`).

---

## 2. Build the Android `.apk` via GitHub Actions

No Android Studio or Java JDK is needed on your Windows PC.

1. Push this repository to GitHub (`main` or `master`).
2. In your GitHub repository, open **Settings → Secrets and variables → Actions → Variables** and add:
   - Name: `VITE_API_URL`
   - Value: `https://your-live-domain.com` *(your deployed backend URL with no trailing slash)*
3. Go to **Actions → Build Android APK → Run workflow** (you can also type `api_url` directly when starting the workflow).
4. Once the workflow finishes, download **`agency-portal-debug-apk`** from the **Artifacts** section and install `app-debug.apk` on your Android phone.

> **Login Note on Android APK:** Google blocks OAuth inside embedded Android WebViews, so the Android APK uses Email + Password login (with Forgot Password support). If your account currently uses Google Sign-In on the website, sign in once on the website and click **Set Password** in the header menu so the same account works in the APK.
