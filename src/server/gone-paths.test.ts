import { describe, expect, it } from "vite-plus/test";
import { goneResponse, isGonePath } from "./gone-paths";

describe("isGonePath", () => {
  it("matches literal and percent-encoded junk paths", () => {
    expect(isGonePath("/$")).toBe(true);
    expect(isGonePath("/&")).toBe(true);
    expect(isGonePath("/%24")).toBe(true);
    expect(isGonePath("/%26")).toBe(true);
    expect(isGonePath(new URL("https://example.com/%24").pathname)).toBe(true);
    expect(isGonePath(new URL("https://example.com/%26").pathname)).toBe(true);
  });

  it("rejects live and unrelated paths", () => {
    expect(isGonePath("/")).toBe(false);
    expect(isGonePath("/gone.html")).toBe(false);
    expect(isGonePath("/contact-us")).toBe(false);
    expect(isGonePath("/$/extra")).toBe(false);
  });
});

describe("goneResponse", () => {
  it("returns 410 with HTML for GET", async () => {
    const res = goneResponse("GET");
    expect(res.status).toBe(410);
    expect(res.headers.get("Content-Type")).toContain("text/html");
    expect(await res.text()).toContain("410 Gone");
  });

  it("returns 410 with empty body for HEAD", async () => {
    const res = goneResponse("HEAD");
    expect(res.status).toBe(410);
    expect(await res.text()).toBe("");
  });
});
