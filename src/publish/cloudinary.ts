/**
 * Javni link za video (Buffer prima samo URL, ne datoteku) – Cloudinary, kao u clipper projektu.
 * Secret CLOUDINARY_URL = cloudinary://API_KEY:API_SECRET@CLOUD_NAME
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

function creds() {
  const u = (process.env.CLOUDINARY_URL ?? '').trim();
  const m = u.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
  if (!m) throw new Error('Nedostaje ili ne valja secret CLOUDINARY_URL (cloudinary://KEY:SECRET@CLOUD).');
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

export async function ping(): Promise<void> {
  const { key, secret, cloud } = creds();
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/usage`, {
    headers: { Authorization: 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64') },
  });
  if (!res.ok) throw new Error(`Cloudinary HTTP ${res.status}`);
}
