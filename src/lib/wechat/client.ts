import { createSettingsToken } from "@/lib/wechat/crypto";
import { formatChinaDateTime } from "@/lib/reminders";

type AccessTokenCache = {
  value: string;
  expiresAt: number;
} | null;

type WechatApiResponse = {
  errcode?: number;
  errmsg?: string;
  access_token?: string;
  expires_in?: number;
};

let accessTokenCache: AccessTokenCache = null;

async function readWechatResponse(response: Response): Promise<WechatApiResponse> {
  const payload = (await response.json()) as WechatApiResponse;

  if (!response.ok) {
    throw new Error(payload.errmsg ?? `Wechat API failed with HTTP ${response.status}`);
  }

  return payload;
}

export async function getAccessToken(input: {
  appId: string;
  appSecret: string;
}) {
  const now = Date.now();

  if (accessTokenCache && accessTokenCache.expiresAt > now + 60_000) {
    return accessTokenCache.value;
  }

  const url = new URL("https://api.weixin.qq.com/cgi-bin/token");
  url.searchParams.set("grant_type", "client_credential");
  url.searchParams.set("appid", input.appId);
  url.searchParams.set("secret", input.appSecret);

  const payload = await readWechatResponse(await fetch(url));

  if (payload.errcode && payload.errcode !== 0) {
    throw new Error(payload.errmsg ?? `Wechat token error: ${payload.errcode}`);
  }

  if (!payload.access_token || !payload.expires_in) {
    throw new Error("Wechat token response did not include access_token");
  }

  accessTokenCache = {
    value: payload.access_token,
    expiresAt: now + payload.expires_in * 1000
  };

  return payload.access_token;
}

export async function sendReminderTemplateMessage(input: {
  openid: string;
  appId: string;
  appSecret: string;
  templateId: string;
  publicBaseUrl: string;
  signingSecret: string;
  now?: Date;
}) {
  const accessToken = await getAccessToken({
    appId: input.appId,
    appSecret: input.appSecret
  });
  const url = new URL("https://api.weixin.qq.com/cgi-bin/message/template/send");
  url.searchParams.set("access_token", accessToken);

  const settingsToken = createSettingsToken(input.openid, input.signingSecret);
  const settingsUrl = `${input.publicBaseUrl}/settings?token=${encodeURIComponent(
    settingsToken
  )}`;
  const now = input.now ?? new Date();
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify({
      touser: input.openid,
      template_id: input.templateId,
      url: settingsUrl,
      data: {
        title: {
          value: "久坐提醒"
        },
        message: {
          value: "该起身活动一下了。伸展腰背，喝口水，给身体一点缓冲。"
        },
        time: {
          value: formatChinaDateTime(now)
        }
      }
    })
  });

  const payload = await readWechatResponse(response);

  if (payload.errcode && payload.errcode !== 0) {
    throw new Error(payload.errmsg ?? `Wechat template error: ${payload.errcode}`);
  }

  return payload;
}

function hasConfiguredTemplateId(templateId: string) {
  const normalized = templateId.trim();
  return normalized.length > 0 && normalized !== "replace-with-test-template-id";
}

async function sendReminderTextMessage(input: {
  openid: string;
  appId: string;
  appSecret: string;
}) {
  const accessToken = await getAccessToken({
    appId: input.appId,
    appSecret: input.appSecret
  });
  const url = new URL("https://api.weixin.qq.com/cgi-bin/message/custom/send");
  url.searchParams.set("access_token", accessToken);

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json"
    },
    body: JSON.stringify({
      touser: input.openid,
      msgtype: "text",
      text: {
        content: "久坐提醒：该起身活动一下啦，放松腰背，喝口水。"
      }
    })
  });

  const payload = await readWechatResponse(response);

  if (payload.errcode && payload.errcode !== 0) {
    throw new Error(payload.errmsg ?? `Wechat custom message error: ${payload.errcode}`);
  }

  return payload;
}

export async function sendReminderMessage(input: {
  openid: string;
  appId: string;
  appSecret: string;
  templateId: string;
  publicBaseUrl: string;
  signingSecret: string;
  now?: Date;
}) {
  if (hasConfiguredTemplateId(input.templateId)) {
    return sendReminderTemplateMessage(input);
  }

  return sendReminderTextMessage(input);
}
