# Turning on accounts (MasterAPI)

The app works without any of this: everyone can read, and the place they stopped is kept on their own device.
Doing these steps adds **sign up / sign in**, and makes **Continue reading, your name and your settings follow you to other devices**.

## How it fits together

```
phone / computer  ──►  this site's server (npm start, on Render)  ──►  MasterAPI (your storage)
   the app               holds the MasterAPI key; checks passwords        accounts and saved places
```

The browser never sees the MasterAPI key. The small server in `server.mjs` and `server/` handles sign-up and sign-in (passwords are stored only as salted
scrypt hashes) and saves each person's place and settings in MasterAPI. That means accounts need the **Render web service**; a static host such as
GitHub Pages can still show the app, and can use the Render server for accounts (step 3).

## 1. Set the environment variables on Render

Open the Render service for this repository → **Environment** → add these, then **Save** (Render redeploys). Build command `npm install && npm run build`,
start command `npm start`.

| Variable | Value |
| --- | --- |
| `MASTERAPI_URL` | `https://masterapi-main-h89a.onrender.com` |
| `MASTERAPI_KEY` | the app key from your MasterAPI console (the same kind of key the old Stock & Sell app used). Keep it secret |
| `SESSION_SECRET` | a long random string, e.g. the output of `openssl rand -hex 32`, or Render's "Generate" button. Without it everyone is signed out on every restart |
| `APP_URL` | this service's address, e.g. `https://your-bible.onrender.com`. Used for the links in emails |
| `ALLOWED_ORIGINS` | only if you also use GitHub Pages: `https://kamogelomosiah-code.github.io` (several can be separated by commas) |

When these are set, the home page shows **Sign in** and the Settings page shows an **Account** section. Without `MASTERAPI_URL` and `MASTERAPI_KEY` the site is a plain reader.

## 2. Turn on email (optional, recommended)

Verification emails and **Forgot password?** need a way to send email. Any provider's SMTP details work (Brevo, Resend, Mailgun and others have free plans;
Gmail works with an "app password"). Add:

| Variable | Example |
| --- | --- |
| `SMTP_URL` | `smtps://username:password@smtp.example.com:465` (if the password has symbols such as `@` or `/`, URL-encode them) |
| `MAIL_FROM` | `Daily Bible <hello@yourdomain.com>` (the address must be one the provider allows you to send from) |

Without these, sign up and sign in work, but no verification email is sent and **Forgot password?** is hidden (it would have no way to reach anyone).
Set `VITE_APP_NAME` on Render too if you want the app's name in the emails.

## 3. GitHub Pages copy (optional)

The Pages site is static, so it needs to be told where the accounts server is: in the repository, **Settings → Secrets and variables → Actions → Variables
→ New repository variable** `VITE_API_URL` = your Render address (no trailing slash), then **Actions → Deploy to GitHub Pages → Run workflow**.
Also set `ALLOWED_ORIGINS` on Render (step 1). Render's free plan sleeps when idle, so the first sign-in after a quiet spell can take up to a minute.

## 4. Try it

Open the site, tap **Sign in → New here? Create an account**, and sign up. Read a chapter, then sign in on a second device or browser:
**Continue reading** should open at the same verse, and your name and text size should be there. Try **Forgot password?** and the link in the email.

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
