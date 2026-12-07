import 'server-only';

const API_ORIGIN = process.env.API_ORIGIN ?? 'http://localhost:4000';

/**
 * Fetch public catalogue data from the API during server rendering.
 * Not cached: published content must appear as soon as an editor publishes it.
 * Returns null for 404 so pages can render notFound().
 */
export async function serverApi<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API_ORIGIN}/api/v1${path}`, {
    cache: 'no-store',
    headers: { accept: 'application/json' },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${path} responded ${res.status}`);
  return (await res.json()) as T;
}
