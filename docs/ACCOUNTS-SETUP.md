# Turning on accounts (MasterAPI)

The app works without any of this: everyone can read, and the place they stopped is kept on their own device.
Doing these steps adds **sign up / sign in**, and makes **Continue reading, your name and your settings follow you to other devices**.

## How it fits together

```
phone / computer  ──►  this site's server (npm start, on Render)  ──►  MasterAPI
   the app               holds the MasterAPI key, nothing else           sign-up, sign-in, saved data, email codes
```

MasterAPI does the accounts: it creates people, checks passwords and sends the 6-digit email codes. Each person's place and settings are saved in MasterAPI
too. The small server in `server.mjs` only passes requests along, so the MasterAPI key never reaches the browser. A static host such as GitHub Pages can
still show the app and use the Render server for accounts (step 3).

## 1. Set the environment variables on Render

Open the Render service → **Environment** → add these, then **Save** (Render redeploys). Build command `npm install && npm run build`, start command `npm start`.

| Variable | Value |
| --- | --- |
| `MASTERAPI_URL` | `https://masterapi-main-h89a.onrender.com` |
| `MASTERAPI_KEY` | your MasterAPI app key (`mk_live_…`). Keep it secret: only here, never in the code or the browser |
| `ALLOWED_ORIGINS` | only if you also use GitHub Pages: `https://kamogelomosiah-code.github.io` (several can be separated by commas) |

When these are set, the home page shows **Sign in** and Settings shows an **Account** section. Without `MASTERAPI_URL` and `MASTERAPI_KEY` the site is a plain reader.

## What the server also does

With `MASTERAPI_URL` and `MASTERAPI_KEY` set, two more things switch on, with nothing else to configure:

- **Explain (AI)** uses MasterAPI's `POST /ai/chat` (streaming). Anyone can use it, limited to 30 questions an hour per visitor.
- **Community** posts are stored in the MasterAPI collection `bible_posts`. Anyone can read them; posting needs an account (10 posts an hour each), and people
  can remove their own posts. There is no moderation screen yet: to take a post down, delete it from `bible_posts` in the MasterAPI console.

## 2. Forgot password (needs one MasterAPI detail)

MasterAPI's SDK can email a code (`otp.send` / `otp.verify`) but has no call for setting a new password after a forgotten one. So **Forgot password?** stays
hidden until you add `MASTERAPI_RESET_PATH`: the path of a MasterAPI call that takes `{ email, password }` and sets that user's password
(for example `/auth/reset-password`). The server only calls it after the emailed code has been checked. If MasterAPI doesn't have one, ask for it, or tell me
and I'll switch to another approach. Signing up and in work without it.

## 3. GitHub Pages copy (optional)

The Pages site is static, so it needs to be told where the accounts server is: in the repository, **Settings → Secrets and variables → Actions → Variables
→ New repository variable** `VITE_API_URL` = your Render address (no trailing slash), then **Actions → Deploy to GitHub Pages → Run workflow**.
Also set `ALLOWED_ORIGINS` on Render (step 1). Render's free plan sleeps when idle, so the first sign-in after a quiet spell can take up to a minute.

## 4. Try it

Open the site, tap **Sign in → New here? Create an account**, and sign up. Read a chapter, then sign in on a second device or browser:
**Continue reading** should open at the same verse, and your name and text size should be there. If you set `MASTERAPI_RESET_PATH`, try **Forgot password?** too.

## Try it on your computer first

```bash
npm run dev:local     # http://localhost:3000
```

This starts a pretend MasterAPI in memory, the accounts server, and the website together. Emails are printed in the terminal instead of sent.
Nothing is saved when you stop it.

## What is stored in MasterAPI

| Key | Holds |
| --- | --- |
| `bible-user-<hash of the email>` | the email, the password hash, whether the email is confirmed, when it was created |
| `bible-profile-<user id>` | `name`, `lastBook` / `lastChapter` / `lastVerse` (the book is a short code such as `JHN`), `updatedAt`, `textSize`, `theme`, `prefsUpdatedAt` |

The newest place and the newest settings win when you sign in on a second device.

## Good to know

- Sign-in lasts 30 days on a device. Changing the password (including through Forgot password) signs out every other device.
- Too many wrong passwords or reset requests are slowed down (kept in memory, so a server restart clears the counts).
- Two people signing up with the same email at the same moment could overwrite each other, because MasterAPI's storage has no "create only if missing". It is very unlikely; if it matters later, MasterAPI needs a conditional write.
- Deleting an account is not in version 1. To remove one, delete its two keys in MasterAPI.
