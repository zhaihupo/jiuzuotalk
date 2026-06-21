import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  saveReminderSettings: vi.fn(),
  verifySettingsToken: vi.fn()
}));

vi.mock("@/lib/env", () => ({
  getSettingsEnv: () => ({
    signingSecret: "test-secret"
  })
}));

vi.mock("@/lib/wechat/crypto", () => ({
  verifySettingsToken: mocks.verifySettingsToken
}));

vi.mock("@/lib/settings", async () => {
  const actual = await vi.importActual<typeof import("@/lib/settings")>("@/lib/settings");

  return {
    ...actual,
    saveReminderSettings: mocks.saveReminderSettings
  };
});

describe("settings route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("persists disabled reminder settings", async () => {
    mocks.verifySettingsToken.mockReturnValue("openid-123");
    mocks.saveReminderSettings.mockResolvedValue({
      enabled: false,
      intervalMinutes: 45,
      startTime: "09:00",
      endTime: "18:00",
      pushplusToken: null,
      nextReminderAt: null
    });

    const { POST } = await import("@/app/api/settings/route");
    const request = new NextRequest("https://example.com/api/settings", {
      method: "POST",
      body: JSON.stringify({
        token: "signed-token",
        enabled: false,
        intervalMinutes: 45,
        startTime: "09:00",
        endTime: "18:00",
        pushplusToken: ""
      })
    });

    const response = await POST(request);
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(mocks.saveReminderSettings).toHaveBeenCalledWith("openid-123", {
      enabled: false,
      intervalMinutes: 45,
      startTime: "09:00",
      endTime: "18:00",
      pushplusToken: ""
    });
    expect(payload.settings.enabled).toBe(false);
    expect(payload.settings.nextReminderAt).toBeNull();
  });
});
