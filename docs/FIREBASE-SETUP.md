# Turning on accounts (Firebase)

The app works without any of this: everyone can read, and the place they stopped is kept on their own device.
Doing these steps adds **sign up / sign in**, and makes **Continue reading, your name and your settings follow you to other devices**.
Everything below is on the free Spark plan; no payment card is needed. It takes about 15 minutes.

## 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> and sign in with a Google account.
2. **Create a project** (any name). You can switch Google Analytics off.

## 2. Turn on email and password sign-in

**Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
(Leave "Email link (passwordless)" off.) Firebase now sends the verification and reset-password emails for you.
To change the sender name or wording: **Authentication → Templates**.

## 3. Create the database

1. **Build → Firestore Database → Create database.**
2. Choose a location close to your readers (for South Africa, **africa-south1 (Johannesburg)**). The location cannot be changed later.
3. Start in **production mode**.
4. Open the **Rules** tab, replace everything with the contents of [`firestore.rules`](../firestore.rules), and **Publish**.
   These rules let each person read and write only their own record, and only the few fields the app saves.

## 4. Get the app's settings

**Project settings (gear icon) → General → Your apps → Add app → Web (`</>`)**. Give it any nickname; skip Firebase Hosting.
Firebase shows a `firebaseConfig` block. You need four values from it:

| Firebase calls it | Variable to set |
| --- | --- |
| `apiKey` | `VITE_FIREBASE_API_KEY` |
| `authDomain` | `VITE_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `VITE_FIREBASE_PROJECT_ID` |
| `appId` | `VITE_FIREBASE_APP_ID` |

These identify your project; they are not passwords and are visible in any website that uses Firebase. Your data is protected by the rules in step 3.
You can also set `VITE_APP_NAME` to change the app's name (it is "Daily Bible" until you do).

## 5. Give the settings to each place the app is hosted

The values are baked in when the site is **built**, so set them first, then rebuild.

**GitHub Pages:** repository **Settings → Secrets and variables → Actions → Variables tab → New repository variable**, once for each
name above (use *Variables*, not *Secrets*). Then **Actions → Deploy to GitHub Pages → Run workflow**.

**Render:** the service's **Environment** tab → add the same variables → **Save**; Render redeploys. (Build command
`npm install && npm run build`, start command `npm start`.)

**Running on your own computer:** copy `.env.example` to `.env.local`, fill it in, `npm run dev`.

## 6. Allow your website addresses

**Authentication → Settings → Authorized domains → Add domain**: `kamogelomosiah-code.github.io` and your Render address
(`something.onrender.com`). Email and password sign-in can work without this, but Firebase checks this list for the links it puts in emails
and for other sign-in methods, so adding them avoids surprises.

## 7. Try it

Open the site, tap **Sign in → New here? Create an account**, sign up, and check that the verification email arrives. Read a chapter, then
sign in on a second device or browser: **Continue reading** should open at the same verse, and your name and text size should be there.
In the Firebase console, **Firestore Database → Data → users** should show one record per account.

## Optional

- **Hosting on Firebase instead:** install the Firebase CLI, run `firebase use --add`, then `npm run build && firebase deploy`.
  `firebase.json` is already set up (the app needs no special routing rules).
- **Restrict the API key** to your website addresses in Google Cloud Console → APIs & Services → Credentials, for extra protection against misuse.
- **Delete an account's data:** Authentication → Users (delete the user) and Firestore → users (delete their record).

## What is saved

One record per user at `users/{uid}`:

| Field | Example | Used for |
| --- | --- | --- |
| `name` | `Nadine` | the greeting |
| `lastBook`, `lastChapter`, `lastVerse` | `JHN`, `3`, `16` | Continue reading (the book is a short code, not the name) |
| `updatedAt` | `1796491642247` | the newest place wins across devices |
| `textSize`, `theme` | `medium`, `light` | settings |
| `prefsUpdatedAt` | `1796491641710` | the newest settings win across devices |
