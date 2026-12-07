import { eq, inArray, references, type Db } from '@devskill/db';

export interface LinkCheckResult {
  url: string;
  status: number;
  ok: boolean;
}

const USER_AGENT = 'DevSkillAI-LinkChecker/0.2 (+reference link verification)';

/**
 * Check reference URLs with a HEAD request (falling back to GET when HEAD is refused).
 * One request per URL, a few in parallel, 10 s timeout. Status 0 means a network error or timeout.
 * Results are stored on the `references` rows so editors and learners can see broken links.
 */
export async function checkLinks(
  db: Db,
  opts: { urls?: string[]; concurrency?: number; timeoutMs?: number; fetchImpl?: typeof fetch } = {},
): Promise<LinkCheckResult[]> {
  const doFetch = opts.fetchImpl ?? fetch;
  const rows = opts.urls?.length
    ? await db.select({ url: references.url }).from(references).where(inArray(references.url, opts.urls))
    : await db.select({ url: references.url }).from(references);
  const queue = rows.map((r) => r.url);
  const results: LinkCheckResult[] = [];

  async function probe(url: string): Promise<number> {
    for (const method of ['HEAD', 'GET'] as const) {
      try {
        const res = await doFetch(url, {
          method,
          redirect: 'follow',
          headers: { 'user-agent': USER_AGENT, accept: 'text/html,*/*' },
          signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
        });
        // Do not download bodies; we only need the status.
        await res.body?.cancel().catch(() => undefined);
        if (method === 'HEAD' && [403, 405, 501].includes(res.status)) continue;
        return res.status;
      } catch {
        if (method === 'GET') return 0;
      }
    }
    return 0;
  }

  async function worker() {
    for (let url = queue.shift(); url; url = queue.shift()) {
      const status = await probe(url);
      results.push({ url, status, ok: status >= 200 && status < 400 });
      await db
        .update(references)
        .set({ lastStatus: status, lastCheckedAt: new Date() })
        .where(eq(references.url, url));
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(opts.concurrency ?? 4, Math.max(queue.length, 1)) }, worker),
  );
  return results.sort((a, b) => a.url.localeCompare(b.url));
}
