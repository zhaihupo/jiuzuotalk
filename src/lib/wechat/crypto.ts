import { createHash, createHmac, timingSafeEqual } from "node:crypto";

type SettingsTokenPayload = {
  openid: string;
};

function timingSafeStringEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);

  return left.length === right.length && timingSafeEqual(left, right);
}

function base64UrlEncode(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function base64UrlDecode(value: string) {
  return Buffer.from(value, "base64url").toString("utf8");
}

export function createWechatSignature(
  token: string,
  timestamp: string,
  nonce: string
) {
  return createHash("sha1")
    .update([token, timestamp, nonce].sort().join(""))
    .digest("hex");
}

export function verifyWechatSignature(input: {
  token: string;
  timestamp: string | null;
  nonce: string | null;
  signature: string | null;
}) {
  if (!input.timestamp || !input.nonce || !input.signature) {
    return false;
  }

  const expected = createWechatSignature(input.token, input.timestamp, input.nonce);
  return timingSafeStringEqual(expected, input.signature.toLowerCase());
}

export function createSettingsToken(openid: string, secret: string) {
  const payload = base64UrlEncode(JSON.stringify({ openid } satisfies SettingsTokenPayload));
  const signature = createHmac("sha256", secret).update(payload).digest("base64url");

  return `${payload}.${signature}`;
}

export function verifySettingsToken(token: string | null | undefined, secret: string) {
  if (!token) {
    return null;
  }

  const [payload, signature, extra] = token.split(".");

  if (!payload || !signature || extra) {
    return null;
  }

  const expected = createHmac("sha256", secret).update(payload).digest("base64url");

  if (!timingSafeStringEqual(expected, signature)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as Partial<SettingsTokenPayload>;
    return typeof parsed.openid === "string" && parsed.openid.length > 0
      ? parsed.openid
      : null;
  } catch {
    return null;
  }
}
