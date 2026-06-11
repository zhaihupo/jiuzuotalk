import { NextRequest, NextResponse } from "next/server";

import { getSettingsEnv } from "@/lib/env";
import {
  ReminderSettingsInput,
  validateReminderSettings
} from "@/lib/reminders";
import { saveReminderSettings, toSettingsViewModel } from "@/lib/settings";
import { verifySettingsToken } from "@/lib/wechat/crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isSettingsInput(value: unknown): value is ReminderSettingsInput {
  if (!value || typeof value !== "object") {
    return false;
  }

  const input = value as Record<string, unknown>;

  return (
    typeof input.enabled === "boolean" &&
    typeof input.intervalMinutes === "number" &&
    typeof input.startTime === "string" &&
    typeof input.endTime === "string" &&
    (typeof input.pushplusToken === "string" ||
      input.pushplusToken === null ||
      typeof input.pushplusToken === "undefined")
  );
}

export async function POST(request: NextRequest) {
  const env = getSettingsEnv();
  const body = (await request.json()) as Record<string, unknown>;
  const token = typeof body.token === "string" ? body.token : null;
  const openid = verifySettingsToken(token, env.signingSecret);

  if (!openid) {
    return NextResponse.json({ error: "无效的设置链接" }, { status: 401 });
  }

  if (!isSettingsInput(body)) {
    return NextResponse.json({ error: "设置参数不完整" }, { status: 400 });
  }

  const input: ReminderSettingsInput = {
    enabled: body.enabled,
    intervalMinutes: body.intervalMinutes,
    startTime: body.startTime,
    endTime: body.endTime,
    pushplusToken:
      typeof body.pushplusToken === "string" || body.pushplusToken === null
        ? body.pushplusToken
        : undefined
  };
  const validationError = validateReminderSettings(input);

  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  const settings = await saveReminderSettings(openid, input);

  return NextResponse.json({
    settings: toSettingsViewModel(settings)
  });
}
