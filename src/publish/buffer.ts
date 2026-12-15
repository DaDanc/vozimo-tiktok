/**
 * Buffer GraphQL API (https://api.buffer.com) – isti način kao u clipper projektu.
 * Secret BUFFER_API_KEY (Buffer → Settings → API). Objavljuje se SAMO na TikTok kanal čije ime
 * odgovara config.json → kanal (vozimo.eu), nikad na druge kanale u istom Bufferu.
 */
const API = 'https://api.buffer.com';

export class BufferError extends Error {}

function key(): string {
  const k = (process.env.BUFFER_API_KEY ?? '').trim();
  if (!k) throw new BufferError('Nedostaje secret BUFFER_API_KEY (vidi README, Faza 3).');
  return k;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function gql<T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    if (res.status === 429) {
      const wait = Number(res.headers.get('Retry-After') ?? '30');
      if (wait > 120) throw new BufferError(`Buffer API limit dosegnut, pokušaj za ${Math.round(wait / 60)} min.`);
      await sleep(wait * 1000);
      continue;
    }
    if (res.status === 401) throw new BufferError('Buffer API ključ ne valja (401). Napravi novi i zamijeni secret.');
    if (!res.ok) {
      if (attempt < 3 && res.status >= 500) {
        await sleep(5000 * (attempt + 1));
        continue;
      }
      throw new BufferError(`Buffer HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    }
    const body = (await res.json()) as { data?: T; errors?: { message?: string }[] };
    if (body.errors?.length) throw new BufferError(body.errors.map((e) => e.message ?? JSON.stringify(e)).join('; '));
    return body.data as T;
  }
  throw new BufferError('Buffer API ne odgovara nakon više pokušaja.');
}

let orgId: string | null = null;
export async function getOrgId(): Promise<string> {
  if (orgId) return orgId;
  const d = await gql<{ account: { organizations: { id: string; name: string }[] } }>('query { account { organizations { id name } } }');
  const o = d.account.organizations[0];
  if (!o) throw new BufferError('Buffer račun nema nijednu organizaciju.');
  return (orgId = o.id);
}

export interface Channel {
  id: string;
  name: string;
  service: string;
  isLocked: boolean;
  isDisconnected: boolean;
}

export async function allChannels(): Promise<Channel[]> {
  const d = await gql<{ channels: Channel[] }>(
    `query($org: OrganizationId!) { channels(input: { organizationId: $org }) { id name service isLocked isDisconnected } }`,
    { org: await getOrgId() },
  );
  return d.channels;
}

const norm = (s: string) => s.toLowerCase().replace(/^@/, '').trim();

/** Točno jedan TikTok kanal s imenom iz configa – inače greška (nikad ne objavljuje "na sve"). */
export async function vozimoChannel(name: string): Promise<Channel> {
  const all = await allChannels();
  const hits = all.filter((c) => c.service.toLowerCase() === 'tiktok' && norm(c.name) === norm(name));
  if (hits.length !== 1) {
    const list = all.map((c) => `${c.service}:${c.name}`).join(', ') || 'nema kanala';
    throw new BufferError(`U Bufferu nije pronađen (jedinstven) TikTok kanal "${name}". Kanali: ${list}`);
  }
  const c = hits[0]!;
  if (c.isLocked || c.isDisconnected) throw new BufferError(`TikTok kanal "${c.name}" u Bufferu je zaključan ili odspojen – ponovno ga poveži.`);
  return c;
}

/** Instagram kanal (ako postoji): jedini Instagram kanal ili onaj s imenom iz configa; null ako ga nema. */
export async function instagramChannel(name: string): Promise<Channel | null> {
  const all = (await allChannels()).filter((c) => c.service.toLowerCase() === 'instagram' && !c.isLocked && !c.isDisconnected);
  if (all.length === 1) return all[0]!;
  return all.find((c) => norm(c.name) === norm(name)) ?? null;
}

/** Facebook stranica (ako je spojena): jedina Facebook stranica ili ona s imenom iz configa; null ako je nema. */
export async function facebookChannel(name: string): Promise<Channel | null> {
  const all = (await allChannels()).filter((c) => c.service.toLowerCase() === 'facebook' && !c.isLocked && !c.isDisconnected);
  if (all.length === 1) return all[0]!;
  return all.find((c) => norm(c.name) === norm(name)) ?? null;
}

/** Postavke za TikTok prema shemi API-ja (polja koja Buffer ne zna se izostavljaju). */
async function tiktokMetadata(aiLabel: boolean): Promise<Record<string, unknown> | null> {
  try {
    const d = await gql<{ __type: { inputFields: { name: string; type: { kind: string; enumValues?: { name: string }[] | null; ofType?: { kind: string; enumValues?: { name: string }[] | null } | null } }[] } | null }>(
      `query { __type(name: "TikTokPostMetadataInput") { inputFields { name type { kind enumValues { name } ofType { kind enumValues { name } } } } } }`,
    );
    const fields = d.__type?.inputFields ?? [];
    const meta: Record<string, unknown> = {};
    for (const f of fields) {
      const base = f.type.kind === 'NON_NULL' ? f.type.ofType : f.type;
      const en = base?.enumValues?.map((e) => e.name) ?? null;
      if (f.name === 'isAiGenerated') meta.isAiGenerated = aiLabel;
      else if (f.name === 'type' && en) meta.type = en.includes('video') ? 'video' : en.includes('post') ? 'post' : en[0];
      else if (f.type.kind === 'NON_NULL' && en) meta[f.name] = en[0];
    }
    return Object.keys(meta).length ? { tiktok: meta } : null;
  } catch {
    return null;
  }
}

const CREATE = `mutation($input: CreatePostInput!) {
  createPost(input: $input) {
    ... on PostActionSuccess { post { id status dueAt } }
    ... on MutationError { message }
  }
}`;

/** `thumbMs` = trenutak u videu (ms) koji TikTok koristi kao naslovnu sliku. */
export async function scheduleVideo(channel: Channel, text: string, videoUrl: string, dueAt: Date, aiLabel: boolean, thumbMs = 1500) {
  const input: Record<string, unknown> = {
    channelId: channel.id,
    text,
    schedulingType: 'automatic',
    mode: 'customScheduled',
    dueAt: dueAt.toISOString(),
    assets: [{ video: { url: videoUrl, metadata: { thumbnailOffset: Math.round(thumbMs) } } }],
  };
  if (channel.service.toLowerCase() === 'facebook') {
    // Facebook stranica: Reel
    input.metadata = { facebook: { type: 'reel' } };
  } else if (channel.service.toLowerCase() === 'instagram') {
    // Instagram: Reel, prikazan i na profilu (feed)
    input.metadata = { instagram: { type: 'reel', shouldShareToFeed: true, isAiGenerated: aiLabel } };
  } else {
    const meta = await tiktokMetadata(aiLabel);
    if (meta) input.metadata = meta;
  }
  const d = await gql<{ createPost: { post?: { id: string; status: string; dueAt: string }; message?: string } }>(CREATE, { input });
  if (!d.createPost.post) throw new BufferError(d.createPost.message ?? JSON.stringify(d.createPost));
  return d.createPost.post;
}

export async function getPost(id: string) {
  const d = await gql<{ post: { id: string; status: string; externalLink: string | null; sentAt: string | null; error: { message: string } | null } }>(
    `query($id: PostId!) { post(input: { id: $id }) { id status externalLink sentAt error { message } } }`,
    { id },
  );
  return d.post;
}

export async function scheduledPosts(channelId: string) {
  const d = await gql<{ posts: { edges: { node: { id: string; dueAt: string | null; text: string | null } }[] } }>(
    `query($org: OrganizationId!, $ch: [ChannelId!]) {
       posts(first: 100, input: { organizationId: $org, filter: { status: [scheduled], channelIds: $ch },
             sort: [{ field: dueAt, direction: asc }] }) { edges { node { id dueAt text } } }
     }`,
    { org: await getOrgId(), ch: [channelId] },
  );
  return d.posts.edges.map((e) => e.node);
}

/** Briše (otkazuje) zakazanu objavu. */
export async function deletePost(id: string) {
  const d = await gql<{ deletePost: { __typename: string; message?: string } }>(
    `mutation($id: PostId!) { deletePost(input: { id: $id }) { __typename ... on MutationError { message } } }`,
    { id },
  );
  if (d.deletePost.message) throw new BufferError(d.deletePost.message);
  return d.deletePost.__typename;
}
