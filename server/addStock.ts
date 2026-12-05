// Quick "Add stock": look a barcode up in public product databases, and recognise a product from a
// photo with Gemini. Both run on this server so the API key never reaches the browser.
import { GoogleGenAI } from "@google/genai";

export interface BarcodeHit {
  found: boolean;
  code: string;
  name?: string;
  brand?: string;
  size?: string;
  category?: string;
  imageUrl?: string;
  source?: string;
}

const UA = "StockAndSell/1.0 (small-shop stock app)";
const clean = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Barcodes are digits (EAN/UPC) or short codes (Code 128/39, QR text). */
export function validBarcode(code: string) {
  return /^[A-Za-z0-9._\-]{3,64}$/.test(code);
}

async function getJson(url: string, timeoutMs = 6000): Promise<any | null> {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

const SOURCE_NAMES: Record<string, string> = {
  "world.openfoodfacts.org": "Open Food Facts",
  "world.openproductsfacts.org": "Open Products Facts",
  "world.openbeautyfacts.org": "Open Beauty Facts",
};

/** Open Food Facts and its sister databases (cosmetics, pet food, everything else). Free, no key. */
async function openFacts(code: string): Promise<BarcodeHit | null> {
  for (const host of Object.keys(SOURCE_NAMES)) {
    const r = await getJson(`https://${host}/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_en,generic_name,brands,quantity,categories,image_front_small_url,image_url`);
    const p = r?.status === 1 ? r.product : null;
    const name = clean(p?.product_name) || clean(p?.product_name_en) || clean(p?.generic_name);
    if (name) {
      const cats = clean(p.categories, 400).split(",").map((c: string) => c.trim()).filter(Boolean);
      return {
        found: true, code, name,
        brand: clean(p.brands).split(",")[0]?.trim() || undefined,
        size: clean(p.quantity, 40) || undefined,
        category: cats[cats.length - 1] || undefined,
        imageUrl: clean(p.image_front_small_url || p.image_url, 400) || undefined,
        source: SOURCE_NAMES[host],
      };
    }
  }
  return null;
}

/** UPCitemdb's free trial endpoint (about 100 lookups a day, no key). Good for non-food goods. */
async function upcItemDb(code: string): Promise<BarcodeHit | null> {
  if (!/^\d{8,14}$/.test(code)) return null;
  const r = await getJson(`https://api.upcitemdb.com/prod/trial/lookup?upc=${code}`);
  const it = r?.code === "OK" && Array.isArray(r.items) ? r.items[0] : null;
  const name = clean(it?.title);
  if (!name) return null;
  const cats = clean(it.category, 400).split(">").map((c: string) => c.trim()).filter(Boolean);
  return {
    found: true, code, name,
    brand: clean(it.brand) || undefined,
    size: clean(it.size, 40) || undefined,
    category: cats[cats.length - 1] || undefined,
    imageUrl: Array.isArray(it.images) ? clean(it.images[0], 400) || undefined : undefined,
    source: "UPCitemdb",
  };
}

const cache = new Map<string, { at: number; hit: BarcodeHit }>();
const DAY = 24 * 60 * 60 * 1000;

export async function lookupBarcode(code: string): Promise<BarcodeHit> {
  const c = cache.get(code);
  if (c && Date.now() - c.at < (c.hit.found ? 7 * DAY : DAY / 4)) return c.hit;
  const hit = (await openFacts(code)) || (await upcItemDb(code)) || { found: false, code };
  if (cache.size > 5000) cache.clear();
  cache.set(code, { at: Date.now(), hit });
  return hit;
}

// ---------------------------------------------------------------------------------------------
// Photo recognition
// ---------------------------------------------------------------------------------------------

export interface PhotoGuess {
  name: string;
  brand?: string;
  size?: string;
  category: string;
  newCategory: boolean;
  unit: string;
  price?: number;
  emoji?: string;
  barcode?: string;
  matchId?: string;
  confidence: "high" | "medium" | "low";
  note?: string;
}

const UNITS = ["each", "pack", "box", "kg", "g", "l", "ml", "m"];

export interface IdentifyInput {
  image: string; // data URL or bare base64 (JPEG/PNG/WebP)
  categories: string[];
  products: Array<{ id: string; name: string }>;
  currency: string;
}

export function parseImage(image: unknown): { mimeType: string; data: string } | null {
  if (typeof image !== "string") return null;
  const m = image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  const mimeType = m ? m[1] : "image/jpeg";
  const data = m ? m[2] : image;
  if (!/^[A-Za-z0-9+/=]+$/.test(data)) return null;
  if (data.length < 100 || data.length > 6_000_000) return null; // about 4.5 MB of picture at most
  return { mimeType, data };
}

export const visionReady = () => Boolean((process.env.GEMINI_API_KEY || "").trim());

function prompt(input: IdentifyInput) {
  const cats = input.categories.slice(0, 60).map((c) => clean(c, 40)).filter(Boolean);
  const known = input.products.slice(0, 400).map((p) => `${clean(p.id, 40)}: ${clean(p.name, 80)}`).join("\n");
  return `You help a small shop add stock. Look at the photo of a product and say what it is.

Reply with ONLY a JSON object, no other text:
{
  "name": "the product as a shop would list it: brand, product and size, e.g. \\"Coca-Cola Original 2L\\" (max 60 characters)",
  "brand": "brand, or empty",
  "size": "size or weight printed on the pack, e.g. \\"500 ml\\", or empty",
  "category": "one of the shop's categories below, exactly as written; if none fits, a short new category name",
  "newCategory": true or false (true only if category is not in the list),
  "unit": one of ${JSON.stringify(UNITS)} (how the shop most likely sells it; usually "each"),
  "price": a typical retail price for one unit in ${clean(input.currency, 8) || "ZAR"}, as a number, or null if you can't tell,
  "emoji": "one emoji that fits the product",
  "barcode": "the barcode digits if they are clearly readable in the photo, otherwise empty",
  "matchId": "the id of the shop's existing product if the photo clearly shows that same product (same item and size), otherwise empty",
  "confidence": "high" | "medium" | "low",
  "note": "if the photo is blurry, shows several products, or no product, say so briefly; otherwise empty"
}

The shop's categories:
${cats.length ? cats.join(", ") : "(none yet)"}

The shop's existing products (id: name):
${known || "(none yet)"}`;
}

function extractJson(text: string): any | null {
  const t = (text || "").replace(/```(json)?/gi, "");
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; }
}

/** Makes sure the model's answer has every field in the right shape. */
export function normaliseGuess(raw: any, input: IdentifyInput): PhotoGuess | null {
  const name = clean(raw?.name, 80);
  if (!name) return null;
  const catRaw = clean(raw?.category, 40);
  const existing = input.categories.find((c) => c.toLowerCase() === catRaw.toLowerCase());
  const price = Number(raw?.price);
  const barcode = clean(raw?.barcode, 64).replace(/\s/g, "");
  const matchId = clean(raw?.matchId, 60);
  return {
    name,
    brand: clean(raw?.brand, 60) || undefined,
    size: clean(raw?.size, 30) || undefined,
    category: existing || catRaw || "Other",
    newCategory: !existing && !!catRaw,
    unit: UNITS.includes(raw?.unit) ? raw.unit : "each",
    price: Number.isFinite(price) && price > 0 && price < 1_000_000 ? Math.round(price * 100) / 100 : undefined,
    emoji: typeof raw?.emoji === "string" ? [...raw.emoji.trim()].slice(0, 2).join("") || undefined : undefined,
    barcode: validBarcode(barcode) ? barcode : undefined,
    matchId: input.products.some((p) => p.id === matchId) ? matchId : undefined,
    confidence: raw?.confidence === "high" || raw?.confidence === "low" ? raw.confidence : "medium",
    note: clean(raw?.note, 200) || undefined,
  };
}

export async function identifyPhoto(input: IdentifyInput, img: { mimeType: string; data: string }): Promise<PhotoGuess | null> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  const response = await ai.models.generateContent({
    // An alias that always points at Google's current Flash model, so this keeps working when
    // older model versions are retired. Set GEMINI_VISION_MODEL to pin a specific one.
    model: (process.env.GEMINI_VISION_MODEL || "gemini-flash-latest").trim(),
    contents: [{ role: "user", parts: [{ inlineData: img }, { text: prompt(input) }] }],
    config: { responseMimeType: "application/json", temperature: 0.2 },
  });
  return normaliseGuess(extractJson(response.text || ""), input);
}
