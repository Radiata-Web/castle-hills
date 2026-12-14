import { describe, expect, it, vi } from "vite-plus/test";
import {
  isHostnameAllowed,
  parseHostnameAllowlist,
  verifyTurnstileToken,
} from "@/lib/turnstile";

describe("isHostnameAllowed", () => {
  const allow = parseHostnameAllowlist(
    "chstainandrestoration.com,preview.chstainandrestoration.com,localhost,cf-preview-castle-hills.ryandey.workers.dev",
  );

  it("accepts exact allowlist hosts", () => {
    expect(isHostnameAllowed("localhost", allow)).toBe(true);
    expect(isHostnameAllowed("chstainandrestoration.com", allow)).toBe(true);
    expect(isHostnameAllowed("preview.chstainandrestoration.com", allow)).toBe(true);
  });

  it("accepts Worker Preview slug hosts under listed parents", () => {
    expect(isHostnameAllowed("develop.preview.chstainandrestoration.com", allow)).toBe(true);
    expect(isHostnameAllowed("cf-preview.preview.chstainandrestoration.com", allow)).toBe(true);
    expect(isHostnameAllowed("www.chstainandrestoration.com", allow)).toBe(true);
  });

  it("rejects unrelated hosts and bare workers.dev siblings", () => {
    expect(isHostnameAllowed("evil.com", allow)).toBe(false);
    expect(isHostnameAllowed("develop-castle-hills.ryandey.workers.dev", allow)).toBe(false);
    expect(isHostnameAllowed("", allow)).toBe(false);
  });
});

describe("verifyTurnstileToken hostname gate", () => {
  it("passes when siteverify hostname is a subdomain of an allowlist entry", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            success: true,
            action: "ballpark-estimate",
            hostname: "develop.preview.chstainandrestoration.com",
          }),
          { status: 200 },
        ),
    ) as unknown as typeof fetch;

    const result = await verifyTurnstileToken("token", {
      secret: "secret",
      expectedAction: "ballpark-estimate",
      expectedHostnames: parseHostnameAllowlist(
        "chstainandrestoration.com,preview.chstainandrestoration.com",
      ),
      fetchImpl,
    });

    expect(result).toEqual({
      ok: true,
      hostname: "develop.preview.chstainandrestoration.com",
      action: "ballpark-estimate",
    });
  });

  it("fails with challenge_failed when hostname is outside the allowlist", async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            success: true,
            action: "ballpark-estimate",
            hostname: "develop-castle-hills.ryandey.workers.dev",
          }),
          { status: 200 },
        ),
    ) as unknown as typeof fetch;

    const result = await verifyTurnstileToken("token", {
      secret: "secret",
      expectedAction: "ballpark-estimate",
      expectedHostnames: parseHostnameAllowlist("preview.chstainandrestoration.com"),
      fetchImpl,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorCodes).toEqual([
        "challenge_failed",
        "action=ballpark-estimate",
        "hostname=develop-castle-hills.ryandey.workers.dev",
      ]);
    }
  });
});
