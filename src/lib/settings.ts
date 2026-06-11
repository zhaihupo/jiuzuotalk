import { ReminderSettings } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  DEFAULT_REMINDER_SETTINGS,
  ReminderSettingsInput,
  calculateNextReminderAt,
  normalizePushPlusToken,
  validateReminderSettings
} from "@/lib/reminders";

export type SettingsViewModel = {
  enabled: boolean;
  intervalMinutes: number;
  startTime: string;
  endTime: string;
  pushplusToken: string;
  nextReminderAt: string | null;
};

export function toSettingsViewModel(settings: ReminderSettings): SettingsViewModel {
  return {
    enabled: settings.enabled,
    intervalMinutes: settings.intervalMinutes,
    startTime: settings.startTime,
    endTime: settings.endTime,
    pushplusToken: settings.pushplusToken ?? "",
    nextReminderAt: settings.nextReminderAt?.toISOString() ?? null
  };
}

export async function ensureUserWithSettings(openid: string) {
  await prisma.wechatUser.upsert({
    where: { openid },
    update: { subscribed: true },
    create: { openid, subscribed: true }
  });

  const existing = await prisma.reminderSettings.findUnique({
    where: { openid }
  });

  if (existing) {
    return existing;
  }

  return prisma.reminderSettings.create({
    data: {
      openid,
      ...DEFAULT_REMINDER_SETTINGS,
      nextReminderAt: calculateNextReminderAt({
        ...DEFAULT_REMINDER_SETTINGS,
        from: new Date()
      })
    }
  });
}

export async function saveReminderSettings(openid: string, input: ReminderSettingsInput) {
  const validationError = validateReminderSettings(input);

  if (validationError) {
    throw new Error(validationError);
  }

  await prisma.wechatUser.upsert({
    where: { openid },
    update: { subscribed: true },
    create: { openid, subscribed: true }
  });

  const normalizedInput = {
    ...input,
    pushplusToken: normalizePushPlusToken(input.pushplusToken)
  };

  return prisma.reminderSettings.upsert({
    where: { openid },
    update: {
      ...normalizedInput,
      nextReminderAt: calculateNextReminderAt({
        ...normalizedInput,
        from: new Date()
      })
    },
    create: {
      openid,
      ...normalizedInput,
      nextReminderAt: calculateNextReminderAt({
        ...normalizedInput,
        from: new Date()
      })
    }
  });
}
