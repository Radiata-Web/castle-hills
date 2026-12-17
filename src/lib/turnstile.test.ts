import { describe, expect, it } from "vite-plus/test";
import { isHostnameAllowed, parseHostnameAllowlist } from "@/lib/turnstile";

describe("isHostnameAllowed", () => {
  const allowlist = parseHostnameAllowlist(
    [
      "chstainandrestoration.com",
      "preview.chstainandrestoration.com",
      "localhost",
      "ryandey.workers.dev",
      "castle-hills.ryandey.workers.dev",
    ].join(","),
  );

  it("matches exact hosts", () => {
    expect(isHostnameAllowed("castle-hills.ryandey.workers.dev", allowlist)).toBe(true);
    expect(isHostnameAllowed("localhost", allowlist)).toBe(true);
  });

  it("matches subdomains of an allowlist entry", () => {
    expect(isHostnameAllowed("develop.preview.chstainandrestoration.com", allowlist)).toBe(true);
    expect(isHostnameAllowed("www.chstainandrestoration.com", allowlist)).toBe(true);
  });

  it("matches Workers version URLs under ryandey.workers.dev", () => {
    // Version hosts are siblings of castle-hills.ryandey.workers.dev, not subdomains of it.
    expect(isHostnameAllowed("74ae1a47-castle-hills.ryandey.workers.dev", allowlist)).toBe(true);
    expect(isHostnameAllowed("abcdef12-castle-hills.ryandey.workers.dev", allowlist)).toBe(true);
  });

  it("rejects hosts outside the allowlist", () => {
    const withoutWorkersDev = parseHostnameAllowlist(
      "chstainandrestoration.com,castle-hills.ryandey.workers.dev",
    );
    expect(
      isHostnameAllowed("74ae1a47-castle-hills.ryandey.workers.dev", withoutWorkersDev),
    ).toBe(false);
    expect(isHostnameAllowed("evil.example.com", allowlist)).toBe(false);
  });
});
