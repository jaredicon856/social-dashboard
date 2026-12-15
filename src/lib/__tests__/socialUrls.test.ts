import { describe, expect, it } from "vitest";
import { accountLabel, cleanProfileUrls } from "../socialUrls";

describe("cleanProfileUrls", () => {
  it("keeps good links, adds https and drops blanks", () => {
    const r = cleanProfileUrls({ instagram: " instagram.com/glenn ", facebook: "", youtube: "https://www.youtube.com/@glenn", linkedin: "https://linkedin.com/in/glenn" });
    expect(r.error).toBeUndefined();
    expect(r.urls).toEqual({ instagram: "https://instagram.com/glenn", youtube: "https://www.youtube.com/@glenn", linkedin: "https://linkedin.com/in/glenn" });
  });
  it("turns @handles into links where the platform allows it", () => {
    const r = cleanProfileUrls({ instagram: "@josiahway", tiktok: "@josiahway", x: "@josiahway", youtube: "@josiahway" });
    expect(r.urls).toEqual({ instagram: "https://instagram.com/josiahway", tiktok: "https://www.tiktok.com/@josiahway", x: "https://x.com/josiahway", youtube: "https://www.youtube.com/@josiahway" });
  });
  it("holds two accounts on one platform", () => {
    expect(cleanProfileUrls({ instagram: "@knowhen | @wonderever2024" }).urls.instagram).toBe("https://instagram.com/knowhen | https://instagram.com/wonderever2024");
  });
  it("removes tracking parameters and accepts a website", () => {
    const r = cleanProfileUrls({ linkedin: "https://www.linkedin.com/in/x-2596201a9?utm_source=share&utm_medium=member_ios", website: "https://www.josiahway.com" });
    expect(r.urls).toEqual({ linkedin: "https://www.linkedin.com/in/x-2596201a9", website: "https://www.josiahway.com" });
  });
  it("refuses a bare handle where a link is needed, and a link to the wrong site, naming the platform", () => {
    expect(cleanProfileUrls({ facebook: "@glenn" }).error).toMatch(/^Facebook:/);
    expect(cleanProfileUrls({ facebook: "https://instagram.com/glenn" }).error).toMatch(/^Facebook:/);
    expect(cleanProfileUrls({ website: "Website in progress" }).error).toMatch(/^Website:/);
  });
  it("returns nothing for empty input", () => {
    expect(cleanProfileUrls(undefined).urls).toEqual({});
  });
});

describe("accountLabel", () => {
  it("shows the account name or the host", () => {
    expect(accountLabel("https://instagram.com/josiahway")).toBe("@josiahway");
    expect(accountLabel("https://www.linkedin.com/in/josiahway")).toBe("@josiahway");
    expect(accountLabel("https://www.youtube.com/@josiahway")).toBe("@josiahway");
    expect(accountLabel("https://www.josiahway.com")).toBe("josiahway.com");
  });
});
