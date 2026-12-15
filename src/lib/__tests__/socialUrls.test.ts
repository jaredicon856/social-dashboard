import { describe, expect, it } from "vitest";
import { cleanProfileUrls } from "../socialUrls";

describe("cleanProfileUrls", () => {
  it("keeps good links, adds https and drops blanks", () => {
    const r = cleanProfileUrls({ instagram: " instagram.com/glenn ", facebook: "", youtube: "https://www.youtube.com/@glenn", linkedin: "https://linkedin.com/in/glenn" });
    expect(r.error).toBeUndefined();
    expect(r.urls).toEqual({ instagram: "https://instagram.com/glenn", youtube: "https://www.youtube.com/@glenn", linkedin: "https://linkedin.com/in/glenn" });
  });
  it("refuses a bare handle and a link to the wrong site, naming the platform", () => {
    expect(cleanProfileUrls({ instagram: "@glenn" }).error).toMatch(/^Instagram:/);
    expect(cleanProfileUrls({ facebook: "https://instagram.com/glenn" }).error).toMatch(/^Facebook:/);
  });
  it("returns nothing for empty input", () => {
    expect(cleanProfileUrls(undefined).urls).toEqual({});
  });
});
