/** A cast member's profile link on each platform. Stored in `social_cast_members.handles`, keyed by platform. */
export const PROFILE_FIELDS = [
  { key: "instagram", label: "Instagram", hosts: ["instagram.com"], example: "https://instagram.com/name" },
  { key: "facebook", label: "Facebook", hosts: ["facebook.com", "fb.com"], example: "https://facebook.com/name" },
  { key: "youtube", label: "YouTube", hosts: ["youtube.com", "youtu.be"], example: "https://youtube.com/@name" },
  { key: "linkedin", label: "LinkedIn", hosts: ["linkedin.com"], example: "https://linkedin.com/in/name" },
] as const;

/** Tidy and check the links. Blank ones are dropped. A missing https:// is added. A link to the wrong site is refused, with a message naming it. */
export function cleanProfileUrls(input: Record<string, string> | null | undefined): { urls: Record<string, string>; error?: string } {
  const urls: Record<string, string> = {};
  for (const f of PROFILE_FIELDS) {
    const raw = (input?.[f.key] ?? "").trim();
    if (!raw) continue;
    const withScheme = /^https?:\/\//i.test(raw) ? raw : /^[\w-]+(\.[\w-]+)+(\/|$)/.test(raw) ? `https://${raw}` : "";
    let host = "";
    try { host = new URL(withScheme).hostname.toLowerCase().replace(/^(www|m)\./, ""); } catch { /* handled below */ }
    if (!host || !f.hosts.some((h) => host === h || host.endsWith(`.${h}`))) return { urls, error: `${f.label}: paste the profile link, for example ${f.example}.` };
    urls[f.key] = withScheme;
  }
  return { urls };
}
