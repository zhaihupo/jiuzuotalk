import { describe, expect, it } from "vitest";

import {
  calculateNextReminderAt,
  normalizePushPlusToken,
  validateReminderSettings
} from "@/lib/reminders";

const baseSettings = {
  enabled: true,
  intervalMinutes: 45,
  startTime: "09:00",
  endTime: "18:00"
};

describe("reminders", () => {
  it("schedules the start time before the daily window", () => {
    const next = calculateNextReminderAt({
      ...baseSettings,
      from: new Date(2026, 5, 9, 8, 30)
    });

    expect(next?.getHours()).toBe(9);
    expect(next?.getMinutes()).toBe(0);
  });

  it("schedules by interval inside the daily window", () => {
    const next = calculateNextReminderAt({
      ...baseSettings,
      from: new Date(2026, 5, 9, 10, 0)
    });

    expect(next?.getHours()).toBe(10);
    expect(next?.getMinutes()).toBe(45);
  });

  it("uses China time even when the server clock is UTC", () => {
    const next = calculateNextReminderAt({
      ...baseSettings,
      from: new Date("2026-06-10T02:24:21.983Z")
    });

    expect(next?.toISOString()).toBe("2026-06-10T03:09:21.983Z");
  });

  it("rolls to the next day when the next interval exceeds the end time", () => {
    const next = calculateNextReminderAt({
      ...baseSettings,
      from: new Date(2026, 5, 9, 17, 30)
    });

    expect(next?.getDate()).toBe(10);
    expect(next?.getHours()).toBe(9);
    expect(next?.getMinutes()).toBe(0);
  });

  it("does not schedule disabled reminders", () => {
    const next = calculateNextReminderAt({
      ...baseSettings,
      enabled: false,
      from: new Date(2026, 5, 9, 10, 0)
    });

    expect(next).toBeNull();
  });

  it("validates interval and time ranges", () => {
    expect(
      validateReminderSettings({
        ...baseSettings,
        intervalMinutes: 10
      })
    ).toContain("提醒间隔");

    expect(
      validateReminderSettings({
        ...baseSettings,
        startTime: "18:00",
        endTime: "09:00"
      })
    ).toContain("开始时间");
  });

  it("normalizes and validates PushPlus tokens", () => {
    expect(normalizePushPlusToken("  abc123  ")).toBe("abc123");
    expect(normalizePushPlusToken("   ")).toBeNull();

    expect(
      validateReminderSettings({
        ...baseSettings,
        pushplusToken: "bad token"
      })
    ).toContain("PushPlus Token");
  });
});
