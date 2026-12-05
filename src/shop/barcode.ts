// One barcode reader for every phone. Chrome on Android has one built in; iPhones and most other
// browsers don't, so there we load a small WebAssembly reader (ZXing) that ships with the app
// (nothing is fetched from another site, so it also works offline once the app has loaded).

export const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code', 'itf'];

export interface Detector { detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string }>> }

let pending: Promise<Detector> | null = null;

export function getDetector(): Promise<Detector> {
  if (!pending) pending = make().catch((e) => { pending = null; throw e; });
  return pending;
}

async function make(): Promise<Detector> {
  const Native = (window as any).BarcodeDetector;
  if (Native) {
    try {
      const supported: string[] = (await Native.getSupportedFormats?.()) || FORMATS;
      const formats = FORMATS.filter((f) => supported.includes(f));
      if (formats.length) return new Native({ formats });
    } catch { /* fall through to the bundled reader */ }
  }
  const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] = await Promise.all([
    import('barcode-detector/ponyfill'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ]);
  prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } });
  return new BarcodeDetector({ formats: FORMATS as any });
}

/** Reads a barcode from a photo, if there is one. Never throws. */
export async function barcodeInPhoto(file: Blob): Promise<string | undefined> {
  try {
    const detector = await getDetector();
    const bitmap = await createImageBitmap(file);
    try {
      const codes = await detector.detect(bitmap);
      return codes[0]?.rawValue || undefined;
    } finally {
      bitmap.close?.();
    }
  } catch {
    return undefined;
  }
}

/** Shrinks a photo to at most `max` pixels on the long side and returns it as a JPEG data URL. */
export async function shrinkPhoto(file: Blob, max = 1024): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', 0.82);
}
