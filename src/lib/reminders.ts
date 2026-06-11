export const DEFAULT_REMINDER_SETTINGS = {
  enabled: true,
  intervalMinutes: 45,
  startTime: "09:00",
  endTime: "18:00",
  pushplusToken: null
} as const;

export const ALLOWED_INTERVALS = [30, 45, 60, 90] as const;

export type ReminderSettingsInput = {
  enabled: boolean;
  intervalMinutes: number;
  startTime: string;
  endTime: string;
  pushplusToken?: string | null;
};

type TimeParts = {
  hours: number;
  minutes: number;
};

const CHINA_TIME_OFFSET_MS = 8 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function parseTime(value: string): TimeParts | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);

  if (!match) {
    return null;
  }

  return {
    hours: Number(match[1]),
    minutes: Number(match[2])
  };
}

function dateAtChinaTime(reference: Date, time: string) {
  const parts = parseTime(time);

  if (!parts) {
    throw new Error(`Invalid time value: ${time}`);
  }

  const chinaReference = new Date(reference.getTime() + CHINA_TIME_OFFSET_MS);
  return new Date(
    Date.UTC(
      chinaReference.getUTCFullYear(),
      chinaReference.getUTCMonth(),
      chinaReference.getUTCDate(),
      parts.hours,
      parts.minutes,
      0,
      0
    ) - CHINA_TIME_OFFSET_MS
  );
}

function addMinutes(value: Date, minutes: number) {
  return new Date(value.getTime() + minutes * 60 * 1000);
}

export function validateReminderSettings(input: ReminderSettingsInput) {
  if (!ALLOWED_INTERVALS.includes(input.intervalMinutes as (typeof ALLOWED_INTERVALS)[number])) {
    return "提醒间隔必须是 30、45、60 或 90 分钟";
  }

  const start = parseTime(input.startTime);
  const end = parseTime(input.endTime);

  if (!start || !end) {
    return "时间格式必须是 HH:mm";
  }

  const startMinutes = start.hours * 60 + start.minutes;
  const endMinutes = end.hours * 60 + end.minutes;

  if (startMinutes >= endMinutes) {
    return "开始时间必须早于结束时间";
  }

  const token = normalizePushPlusToken(input.pushplusToken);

  if (token && (token.length > 128 || /\s/.test(token))) {
    return "PushPlus Token 格式不正确";
  }

  return null;
}

export function normalizePushPlusToken(value: string | null | undefined) {
  const token = value?.trim() ?? "";
  return token.length > 0 ? token : null;
}

export function calculateNextReminderAt(
  input: ReminderSettingsInput & {
    from: Date;
  }
) {
  if (!input.enabled) {
    return null;
  }

  const error = validateReminderSettings(input);

  if (error) {
    throw new Error(error);
  }

  const todayStart = dateAtChinaTime(input.from, input.startTime);
  const todayEnd = dateAtChinaTime(input.from, input.endTime);

  if (input.from < todayStart) {
    return todayStart;
  }

  const candidate = addMinutes(input.from, input.intervalMinutes);

  if (input.from <= todayEnd && candidate <= todayEnd) {
    return candidate;
  }

  return new Date(todayStart.getTime() + ONE_DAY_MS);
}

export function formatChinaDateTime(value: Date) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    dateStyle: "medium",
    timeStyle: "short",
    hour12: false
  }).format(value);
}
