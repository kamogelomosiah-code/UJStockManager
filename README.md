# Stock & Sell

A phone-first stock manager and till (mini point of sale) for any small shop: spaza, boutique, hardware,
cafeteria, pharmacy counter. React + Vite on the front end, Express on the server. The full UI plan is in
[docs/UI-PLAN.md](docs/UI-PLAN.md).

## What it does (3 Dec 2026)

| | |
| --- | --- |
| **Sell** | Product tiles with stock left, search, category chips, barcode (camera, USB/Bluetooth scanner or typed), cart with quantity steppers and discount, tax (none / included / added), Cash with change, Card, Mobile money, receipt to share or print |
| **Add stock** | One button from Home or Stock. **Scan a barcode**: a product you already have just asks how many came in; a new one is filled in from public product lists (Open Food Facts and its sister sites, then UPCitemdb). **Take a photo**: the barcode in the photo is read if there is one, and AI (Gemini) suggests the name, size, category, a typical price and an emoji, or spots that it's a product you already stock. Check, type the quantity and save; it's ready for the next item |
| **Stock** | Every product with its total and **where it is** (shop floor, storeroom, fridge, van…), filters for low / out, sort, value at cost. Per product: receive a delivery, count a shelf, move between places, write off, full history |
| **Home** | Today's takings, sales, items and profit vs last week, a 7-day chart, what needs attention, best sellers, stock value |
| **Sales** | History by day, receipts, void with reason (stock goes back), CSV export |
| **More** | Reorder list (share as a shopping list), **count stock** (type what's on a shelf, review the differences, save with a reason), **stock history** (every change: what, when, why, who; filter and CSV), places, categories, **import products from CSV** (preview with errors before anything changes) and export, backup |
| **Your business** (Owner) | **Logo, name and brand colour**: the logo shows on sign-in, the top bar, receipts, the browser tab and the home-screen icon; the colour paints the whole app (darkened automatically if too light for white text). **Receipts and VAT**: currency, VAT included/added and rate, VAT number (receipts then say TAX INVOICE), address, phone, email, company reg. number, receipt note |
| **Roles** | Owner (`ADMIN_PASSCODE`): everything. The shop's tablet signs in with the Staff passcode (`OWNER_PASSCODE`, name kept for older setups); if the owner has added staff, each person then picks their name and types a PIN, and gets the **Manager** or **Cashier** permissions the owner ticked (discounts, voids, receiving, stock adjustments, products and prices, seeing costs). The tablet locks after a few idle minutes. Every sale and stock change records who did it |
| **Products** | Can be hidden from the till without losing history, or marked **not stock tracked** (delivery fee, service) |
| **Offline and shared** | Saved on the device first. With MasterAPI connected, every phone shares one shop; records are **merged**, and stock is the sum of movements, so two phones selling at once both count |

The old cafeteria data is converted automatically the first time (each item becomes a product with its stock at its old location).
The camera barcode reader uses the phone's own reader where there is one (Chrome on Android) and a bundled reader everywhere else (iPhone Safari, Firefox), so scanning works on any phone with a camera.
PINs and permissions are checked in the app; the two passcodes are what the server checks. The home-screen icon and name come from the shared shop, so they need MasterAPI; without it the app tab still shows the logo.
**Not verified:** scanning with a real phone camera (tested with photos of barcodes in a desktop browser), the live product databases and Gemini photo recognition (tested with stand-in answers), MasterAPI on Render.

## Run locally

**Prerequisite:** Node.js 18 or newer.

```bash
npm install
cp .env.example .env     # then fill in what you need (see below)
npm run dev              # http://localhost:3000
```

With nothing set, development uses the demo passcodes **admin123** (Owner) and **owner123** (Staff).

### Settings

| Variable | What it does |
| --- | --- |
| `OWNER_PASSCODE`, `ADMIN_PASSCODE` | The sign-in passcodes. **Required in production.** |
| `SESSION_SECRET` | Signs sessions; set a long random value |
| `MASTERAPI_URL`, `MASTERAPI_KEY` | Shared stock and AI through MasterAPI (optional) |
| `GEMINI_API_KEY` | Recognises products from photos in **Add stock**, and is the fallback AI if MasterAPI cannot answer (optional; get one at https://aistudio.google.com/apikey) |
| `GEMINI_VISION_MODEL` | Pins the model for photo recognition (optional; default `gemini-flash-latest`) |

Other scripts: `npm run lint` (type check), `npm run build`, `npm start` (runs the built server).

## Layout

```
src/components/   screens (Dashboard, InventoryList, Scanner, Orders, StockHistory, CopilotView, …)
src/inventoryEngine.ts   stock logic and browser storage
server.ts         Express server: sign-in (/api/login), shared stock (/api/state) and AI (/api/gemini/*). The keys stay here
server/addStock.ts   barcode lookup (/api/lookup/barcode/:code) and photo recognition (/api/ai/identify)
src/shop/screens/AddStock.tsx   the Add stock screen; src/shop/barcode.ts   the barcode reader
src/lib/cloudSync.ts   keeps the stock the same on every device
```
