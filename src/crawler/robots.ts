export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export interface RobotsPolicy {
  isAllowed: (path: string) => boolean;
  crawlDelayMs: number | null;
}

interface RobotsRule {
  allow: boolean;
  pattern: string;
}

interface RobotsGroup {
  agents: string[];
  rules: RobotsRule[];
  crawlDelayMs: number | null;
}

const ALLOW_ALL_POLICY: RobotsPolicy = {
  isAllowed: () => true,
  crawlDelayMs: null,
};

const DISALLOW_ALL_POLICY: RobotsPolicy = {
  isAllowed: () => false,
  crawlDelayMs: null,
};

function parseGroups(content: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  let seenRuleInGroup = false;

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line) {
      if (current && seenRuleInGroup) {
        groups.push(current);
        current = null;
        seenRuleInGroup = false;
      }
      continue;
    }

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === "user-agent") {
      if (!current || seenRuleInGroup) {
        if (current) groups.push(current);
        current = { agents: [], rules: [], crawlDelayMs: null };
        seenRuleInGroup = false;
      }
      if (value) current.agents.push(value.toLowerCase());
      continue;
    }

    if (!current) continue;

    if (directive === "disallow") {
      seenRuleInGroup = true;
      if (value) {
        current.rules.push({ allow: false, pattern: value });
      }
    } else if (directive === "allow") {
      seenRuleInGroup = true;
      if (value) {
        current.rules.push({ allow: true, pattern: value });
      }
    } else if (directive === "crawl-delay") {
      seenRuleInGroup = true;
      const seconds = Number(value);
      if (Number.isFinite(seconds) && seconds >= 0) {
        current.crawlDelayMs = Math.round(seconds * 1000);
      }
    }
  }

  if (current) groups.push(current);
  return groups;
}

function matchesPattern(path: string, pattern: string): boolean {
  const cleanPattern = pattern.endsWith("$") ? pattern.slice(0, -1) : pattern;
  const escaped = cleanPattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  const regex = new RegExp(`^${escaped}${pattern.endsWith("$") ? "$" : ""}`);
  return regex.test(path);
}

/**
 * Parses a robots.txt document for the given User-Agent.
 */
export function parseRobotsTxt(content: string, userAgent: string): RobotsPolicy {
  const groups = parseGroups(content);
  const agentToken = userAgent.split("/")[0].trim().toLowerCase();

  const specific = groups.filter((g) =>
    g.agents.some((a) => a !== "*" && agentToken.includes(a))
  );
  const wildcard = groups.filter((g) => g.agents.includes("*"));
  const activeGroups = specific.length > 0 ? specific : wildcard;

  if (activeGroups.length === 0) {
    return ALLOW_ALL_POLICY;
  }

  const rules = activeGroups.flatMap((g) => g.rules);
  const delays = activeGroups
    .map((g) => g.crawlDelayMs)
    .filter((d): d is number => d !== null);
  const crawlDelayMs = delays.length > 0 ? Math.max(...delays) : null;

  return {
    crawlDelayMs,
    isAllowed: (path: string) => {
      const normalized = path.startsWith("/") ? path : `/${path}`;
      let bestRule: RobotsRule | null = null;

      for (const rule of rules) {
        if (!matchesPattern(normalized, rule.pattern)) continue;
        if (
          !bestRule ||
          rule.pattern.length > bestRule.pattern.length ||
          (rule.pattern.length === bestRule.pattern.length && rule.allow)
        ) {
          bestRule = rule;
        }
      }

      return bestRule ? bestRule.allow : true;
    },
  };
}

export interface PoliteFetcherOptions {
  userAgent: string;
  minDelayMs?: number;
  maxRetries?: number;
  fetchImpl?: FetchFn;
  sleepImpl?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Creates a fetch wrapper that enforces robots.txt, per-host rate limiting,
 * an identifiable User-Agent header, and retries on transient HTTP errors.
 */
export function createPoliteFetcher(options: PoliteFetcherOptions): FetchFn {
  const minDelayMs = options.minDelayMs ?? 500;
  const maxRetries = options.maxRetries ?? 2;
  const fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  const sleepImpl = options.sleepImpl ?? defaultSleep;

  const robotsCache = new Map<string, Promise<RobotsPolicy>>();
  const lastRequestByOrigin = new Map<string, number>();

  async function getPolicy(origin: string): Promise<RobotsPolicy> {
    let cached = robotsCache.get(origin);
    if (!cached) {
      cached = (async () => {
        try {
          const res = await fetchImpl(`${origin}/robots.txt`, {
            headers: { "User-Agent": options.userAgent },
          });
          if (res.status === 404 || res.status === 410) {
            return ALLOW_ALL_POLICY;
          }
          if (!res.ok) {
            return DISALLOW_ALL_POLICY;
          }
          const text = await res.text();
          return parseRobotsTxt(text, options.userAgent);
        } catch {
          return DISALLOW_ALL_POLICY;
        }
      })();
      robotsCache.set(origin, cached);
    }
    return cached;
  }

  return async (url: string, init?: RequestInit): Promise<Response> => {
    const parsed = new URL(url);
    const policy = await getPolicy(parsed.origin);
    const pathWithQuery = `${parsed.pathname}${parsed.search}`;

    if (!policy.isAllowed(pathWithQuery)) {
      throw new Error(`Blocked by robots.txt for ${parsed.origin}${pathWithQuery}`);
    }

    const requiredDelay = Math.max(minDelayMs, policy.crawlDelayMs ?? 0);
    const lastTs = lastRequestByOrigin.get(parsed.origin);
    if (lastTs !== undefined && requiredDelay > 0) {
      const elapsed = Date.now() - lastTs;
      if (elapsed < requiredDelay) {
        await sleepImpl(requiredDelay - elapsed);
      }
    }

    let attempt = 0;
    while (true) {
      lastRequestByOrigin.set(parsed.origin, Date.now());
      const headers = new Headers(init?.headers);
      headers.set("User-Agent", options.userAgent);

      const response = await fetchImpl(url, { ...init, headers });
      const isTransient = response.status === 429 || response.status >= 500;
      if (!isTransient || attempt >= maxRetries) {
        return response;
      }
      attempt += 1;
      await sleepImpl(Math.max(requiredDelay, 250) * attempt);
    }
  };
}
