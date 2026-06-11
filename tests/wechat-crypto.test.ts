import { describe, expect, it } from "vitest";

import {
  createSettingsToken,
  createWechatSignature,
  verifySettingsToken,
  verifyWechatSignature
} from "@/lib/wechat/crypto";

describe("wechat crypto", () => {
  it("verifies WeChat callback signatures", () => {
    const token = "test-token";
    const timestamp = "1710000000";
    const nonce = "nonce-value";
    const signature = createWechatSignature(token, timestamp, nonce);

    expect(
      verifyWechatSignature({
        token,
        timestamp,
        nonce,
        signature
      })
    ).toBe(true);
  });

  it("rejects invalid WeChat callback signatures", () => {
    expect(
      verifyWechatSignature({
        token: "test-token",
        timestamp: "1710000000",
        nonce: "nonce-value",
        signature: "bad-signature"
      })
    ).toBe(false);
  });

  it("round-trips signed settings tokens", () => {
    const token = createSettingsToken("openid-123", "secret");

    expect(verifySettingsToken(token, "secret")).toBe("openid-123");
  });

  it("rejects tampered settings tokens", () => {
    const token = createSettingsToken("openid-123", "secret");
    const [payload, signature] = token.split(".");
    const tampered = `${payload}.${signature.slice(0, -1)}x`;

    expect(verifySettingsToken(tampered, "secret")).toBeNull();
    expect(verifySettingsToken(token, "another-secret")).toBeNull();
  });
});
