/**
 * Javni link za video (Buffer prima samo URL, ne datoteku) – Cloudinary, kao u clipper projektu.
 * Secret CLOUDINARY_URL = cloudinary://API_KEY:API_SECRET@CLOUD_NAME
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

function creds() {
  // 1) tri odvojena secreta (kako ih Cloudinary konzola prikazuje)
  const [cn, ak, as] = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].map((k) => (process.env[k] ?? '').trim());
  if (cn && ak && as) return { key: ak, secret: as, cloud: cn };
  // 2) ili jedan CLOUDINARY_URL; tolerantno: dopušta zalijepljeno "CLOUDINARY_URL=...", navodnike, razmake i nove retke
  const u = (process.env.CLOUDINARY_URL ?? '')
    .trim()
    .replace(/^(export\s+)?CLOUDINARY_URL\s*=\s*/i, '')
    .replace(/^["'<]+|["'>]+$/g, '')
    .replace(/\s+/g, '');
  const m = u.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
  if (!m) {
    // dijagnostika bez otkrivanja vrijednosti
    const hint = !u
      ? 'secret je prazan'
      : `duljina ${u.length}, počinje s "cloudinary://": ${u.startsWith('cloudinary://')}, ima ":" ${u.includes(':')}, ima "@": ${u.includes('@')}`;
    throw new Error(`Ne valja secret CLOUDINARY_URL – treba oblik cloudinary://API_KEY:API_SECRET@CLOUD_NAME (${hint}).`);
  }
  return { key: m[1]!, secret: m[2]!, cloud: m[3]! };
}

const sign = (params: Record<string, string>, secret: string) =>
  createHash('sha1')
    .update(
      Object.keys(params)
        .sort()
        .map((k) => `${k}=${params[k]}`)
        .join('&') + secret,
    )
    .digest('hex');

export async function uploadVideo(file: string, publicId: string): Promise<string> {
  const { key, secret, cloud } = creds();
  const params = { folder: 'vozimo-tiktok', overwrite: 'true', public_id: publicId, timestamp: String(Math.floor(Date.now() / 1000)) };
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.append(k, v);
  form.append('api_key', key);
  form.append('signature', sign(params, secret));
  form.append('file', new Blob([readFileSync(file)], { type: 'video/mp4' }), `${publicId}.mp4`);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/video/upload`, { method: 'POST', body: form });
  const body = (await res.json()) as { secure_url?: string; error?: { message: string } };
  if (!res.ok || !body.secure_url) throw new Error(`Cloudinary upload nije uspio: ${body.error?.message ?? res.status}`);
  return body.secure_url;
}

/** Provjera kao prava objava: potpisani upload male slike (1×1 px). */
export async function ping(): Promise<void> {
  const { key, secret, cloud } = creds();
  const params = { folder: 'vozimo-tiktok', overwrite: 'true', public_id: 'provjera', timestamp: String(Math.floor(Date.now() / 1000)) };
  const form = new FormData();
  for (const [k, v] of Object.entries(params)) form.append(k, v);
  form.append('api_key', key);
  form.append('signature', sign(params, secret));
  form.append('file', 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');
  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, { method: 'POST', body: form });
  const body = (await res.json().catch(() => ({}))) as { error?: { message: string } };
  if (!res.ok) throw new Error(`Cloudinary HTTP ${res.status}: ${body.error?.message ?? 'nepoznata greška'} (cloud name duljine ${cloud.length}, API key duljine ${key.length}, samo znamenke: ${/^\d+$/.test(key)})`);
}
