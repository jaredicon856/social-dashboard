/** A cast member's profile links, stored in `social_cast_members.handles` keyed by platform. A platform can hold more than one account, joined with " | ". */
interface Field { key: string; label: string; hosts: readonly string[]; example: string; fromHandle?: (name: string) => string }

export const PROFILE_FIELDS: readonly Field[] = [
  { key: "instagram", label: "Instagram", hosts: ["instagram.com"], example: "https://instagram.com/name", fromHandle: (n) => `https://instagram.com/${n}` },
  { key: "facebook", label: "Facebook", hosts: ["facebook.com", "fb.com"], example: "https://facebook.com/name" },
  { key: "youtube", label: "YouTube", hosts: ["youtube.com", "youtu.be"], example: "https://youtube.com/@name", fromHandle: (n) => `https://www.youtube.com/@${n}` },
  { key: "linkedin", label: "LinkedIn", hosts: ["linkedin.com"], example: "https://linkedin.com/in/name" },
  { key: "tiktok", label: "TikTok", hosts: ["tiktok.com"], example: "https://tiktok.com/@name", fromHandle: (n) => `https://www.tiktok.com/@${n}` },
  { key: "x", label: "X", hosts: ["x.com", "twitter.com"], example: "https://x.com/name", fromHandle: (n) => `https://x.com/${n}` },
  { key: "website", label: "Website", hosts: [], example: "https://example.com" },
];

export const splitAccounts = (v: string | null | undefined) => (v ?? "").split(/\s*(?:\||\n|,\s)\s*/).map((s) => s.trim()).filter(Boolean);

/** Short text for a link: the account name for social sites, the host for a website. */
export function accountLabel(url: string) {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/^\/+|\/+$/g, "").replace(/^in\//, "");
    return path ? (path.startsWith("@") || u.hostname.includes("youtu") ? path : `@${path.split("/").pop()}`) : u.hostname.replace(/^www\./, "");
  } catch { return url; }
}

function cleanOne(f: Field, raw: string): string | null {
  const part = raw.trim();
  if (f.fromHandle && (/^@[\w.]+$/.test(part) || /^\w+$/.test(part))) return f.fromHandle(part.replace(/^@/, ""));
  const withScheme = /^https?:\/\//i.test(part) ? part : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(part) ? `https://${part}` : "";
  let u: URL;
  try { u = new URL(withScheme); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
  if (f.hosts.length && !f.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return null;
  // Share links carry tracking parameters the team doesn't need.
  for (const k of [...u.searchParams.keys()]) if (/^(utm_|trk|igsh|si$)/i.test(k)) u.searchParams.delete(k);
  const s = u.toString();
  return u.pathname === "/" && !u.search ? s.replace(/\/$/, "") : s;
}

/** Tidy and check the links. Blank ones are dropped. A missing https:// is added, an @handle becomes a link where the platform allows it, and tracking parameters are removed. A link to the wrong site is refused with a message naming the platform. */
export function cleanProfileUrls(input: Record<string, string> | null | undefined): { urls: Record<string, string>; error?: string } {
  const urls: Record<string, string> = {};
  for (const f of PROFILE_FIELDS) {
    const parts = splitAccounts(input?.[f.key]);
    if (!parts.length) continue;
    const out: string[] = [];
    for (const p of parts) {
      const c = cleanOne(f, p);
      if (!c) return { urls, error: f.key === "website" ? `Website: paste the web address, for example ${f.example}.` : `${f.label}: paste the profile link${f.fromHandle ? " or an @handle" : ""}, for example ${f.example}.` };
      out.push(c);
    }
    urls[f.key] = out.join(" | ");
  }
  return { urls };
}
