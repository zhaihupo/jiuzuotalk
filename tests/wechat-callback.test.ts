import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { createWechatSignature } from "@/lib/wechat/crypto";

describe("wechat callback route", () => {
  it("returns echostr for valid WeChat server verification", async () => {
    process.env.WECHAT_TOKEN = "callback-token";
    process.env.PUBLIC_BASE_URL = "https://example.com";
    process.env.SIGNING_SECRET = "secret";
    process.env.DATABASE_URL = "file:./test.db";

    const timestamp = "1710000000";
    const nonce = "nonce-value";
    const signature = createWechatSignature("callback-token", timestamp, nonce);
    const { GET } = await import("@/app/api/wechat/callback/route");
    const request = new NextRequest(
      `https://example.com/api/wechat/callback?signature=${signature}&timestamp=${timestamp}&nonce=${nonce}&echostr=hello`
    );

    const response = await GET(request);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("hello");
  });

  it("rejects invalid WeChat server verification", async () => {
    process.env.WECHAT_TOKEN = "callback-token";
    process.env.PUBLIC_BASE_URL = "https://example.com";
    process.env.SIGNING_SECRET = "secret";
    process.env.DATABASE_URL = "file:./test.db";

    const { GET } = await import("@/app/api/wechat/callback/route");
    const request = new NextRequest(
      "https://example.com/api/wechat/callback?signature=bad&timestamp=1710000000&nonce=nonce-value&echostr=hello"
    );

    const response = await GET(request);

    expect(response.status).toBe(401);
  });
});
