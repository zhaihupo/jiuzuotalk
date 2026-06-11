import { formatChinaDateTime } from "../reminders.js";

const PUSHPLUS_SEND_URL = "https://www.pushplus.plus/send";

type PushPlusResponse = {
  code?: number | string;
  msg?: string;
  message?: string;
  data?: unknown;
};

async function readPushPlusResponse(response: Response): Promise<PushPlusResponse> {
  const text = await response.text();
  let payload: PushPlusResponse;

  try {
    payload = JSON.parse(text) as PushPlusResponse;
  } catch {
    throw new Error(
      response.ok
        ? "PushPlus 返回了无法解析的响应"
        : `PushPlus HTTP ${response.status}: ${text}`
    );
  }

  if (!response.ok) {
    throw new Error(payload.msg ?? payload.message ?? `PushPlus HTTP ${response.status}`);
  }

  const code = Number(payload.code);

  if (code !== 200) {
    throw new Error(payload.msg ?? payload.message ?? `PushPlus error: ${payload.code}`);
  }

  return payload;
}

export async function sendPushPlusReminder(input: {
  token: string;
  now?: Date;
}) {
  const now = input.now ?? new Date();
  const response = await fetch(PUSHPLUS_SEND_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify({
      token: input.token,
      title: "久坐提醒",
      content: `该起身活动一下啦，放松腰背，喝口水。\n时间：${formatChinaDateTime(now)}`,
      template: "txt",
      channel: "wechat"
    })
  });

  return readPushPlusResponse(response);
}
