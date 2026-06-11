import { afterEach, describe, expect, it, vi } from "vitest";

import { sendPushPlusReminder } from "@/lib/pushplus/client";

describe("pushplus client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends a reminder through PushPlus", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ code: 200, msg: "success" }), {
        headers: { "content-type": "application/json" }
      })
    );

    await sendPushPlusReminder({
      token: "push-token",
      now: new Date("2026-06-10T03:00:00.000Z")
    });

    const [url, init] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;

    expect(url).toBe("https://www.pushplus.plus/send");
    expect(init?.method).toBe("POST");
    expect(body.token).toBe("push-token");
    expect(body.title).toBe("久坐提醒");
    expect(body.template).toBe("txt");
    expect(body.channel).toBe("wechat");
  });

  it("throws when PushPlus rejects the request", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ code: 900, msg: "invalid token" }), {
        headers: { "content-type": "application/json" }
      })
    );

    await expect(sendPushPlusReminder({ token: "bad-token" })).rejects.toThrow(
      "invalid token"
    );
  });
});
