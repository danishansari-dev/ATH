/**
 * URL, hostname, and glob-pattern matching utilities for per-site pause and exclusion lists.
 * Designed so private exclusions evaluate locally without storing or sending URLs remotely.
 */

/**
 * Safely parses a URL string and returns its lowercase hostname without throwing on malformed input.
 * @param rawUrl - Page URL string
 * @returns Lowercase hostname or empty string for unsupported/invalid URLs
 */
export function extractHostname(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return '';
    }
    return parsed.hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Returns whether a URL points to an analyzable HTTP(S) page rather than browser chrome/internal pages.
 * @param rawUrl - Candidate page URL
 * @returns True if the extension can analyze the URL
 */
export function isSupportedWebUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Converts a user-entered exclusion rule (domain, wildcard host, or URL glob) into a safe RegExp.
 * @param pattern - Raw rule such as "mail.google.com", "*.bank.com", or "https://example.com/admin/*"
 * @returns Compiled RegExp or null when pattern is empty
 */
function compileExclusionPattern(pattern: string): { mode: 'host' | 'url'; regex: RegExp } | null {
  const trimmed = pattern.trim().toLowerCase();
  if (!trimmed) return null;

  const isUrlPattern = trimmed.includes('/') || trimmed.includes('://');
  const escaped = trimmed
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');

  if (isUrlPattern) {
    return { mode: 'url', regex: new RegExp(`^${escaped}`, 'i') };
  }

  // Domain rules match exact host or subdomains unless user explicitly provided a wildcard.
  const hostPattern = trimmed.startsWith('*.')
    ? `^(.+\\.)?${escaped.slice(4)}$`
    : `^(.*\\.)?${escaped}$`;

  return { mode: 'host', regex: new RegExp(hostPattern, 'i') };
}

/**
 * Checks whether a webpage URL matches any rule in the user's global exclusion list.
 * @param rawUrl - Full webpage URL
 * @param excludedPatterns - Array of user exclusion rules
 * @returns True if highlighting must stay inactive on this URL
 */
export function isUrlExcluded(rawUrl: string, excludedPatterns: string[]): boolean {
  if (!isSupportedWebUrl(rawUrl) || excludedPatterns.length === 0) {
    return false;
  }

  const normalizedUrl = rawUrl.toLowerCase();
  const hostname = extractHostname(rawUrl);
  if (!hostname) return true;

  for (const rule of excludedPatterns) {
    const compiled = compileExclusionPattern(rule);
    if (!compiled) continue;
    if (compiled.mode === 'host' && compiled.regex.test(hostname)) {
      return true;
    }
    if (compiled.mode === 'url' && compiled.regex.test(normalizedUrl)) {
      return true;
    }
  }

  return false;
}

/**
 * Checks whether highlighting is paused on the current hostname.
 * @param hostname - Current page hostname
 * @param pausedHosts - List of paused hostnames
 * @returns True if paused on this hostname
 */
export function isHostPaused(hostname: string, pausedHosts: string[]): boolean {
  if (!hostname) return false;
  const target = hostname.toLowerCase();
  return pausedHosts.some((h) => h.toLowerCase() === target);
}
