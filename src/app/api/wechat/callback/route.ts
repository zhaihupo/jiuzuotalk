import { NextRequest, NextResponse } from "next/server";

import { getWechatCallbackEnv, getWechatSignatureEnv } from "@/lib/env";
import { ensureUserWithSettings } from "@/lib/settings";
import { createSettingsToken, verifyWechatSignature } from "@/lib/wechat/crypto";
import { createTextReply, parseWechatMessage } from "@/lib/wechat/xml";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function plainText(content: string, init?: ResponseInit) {
  return new NextResponse(content, {
    ...init,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      ...init?.headers
    }
  });
}

function xmlText(content: string) {
  return new NextResponse(content, {
    headers: {
      "content-type": "application/xml; charset=utf-8"
    }
  });
}

function verifyRequestSignature(request: NextRequest) {
  const env = getWechatSignatureEnv();
  const { searchParams } = new URL(request.url);

  return verifyWechatSignature({
    token: env.wechatToken,
    timestamp: searchParams.get("timestamp"),
    nonce: searchParams.get("nonce"),
    signature: searchParams.get("signature")
  });
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const echostr = searchParams.get("echostr");

  if (!verifyRequestSignature(request) || !echostr) {
    return plainText("invalid signature", { status: 401 });
  }

  return plainText(echostr);
}

export async function POST(request: NextRequest) {
  if (!verifyRequestSignature(request)) {
    return plainText("invalid signature", { status: 401 });
  }

  const env = getWechatCallbackEnv();
  const body = await request.text();
  const message = parseWechatMessage(body);

  if (!message) {
    return plainText("success");
  }

  if (message.msgType === "event" && message.event?.toLowerCase() === "unsubscribe") {
    await prisma.wechatUser.updateMany({
      where: { openid: message.fromUserName },
      data: { subscribed: false }
    });

    return plainText("success");
  }

  if (message.msgType === "event" && message.event?.toLowerCase() === "subscribe") {
    await ensureUserWithSettings(message.fromUserName);

    return xmlText(
      createTextReply({
        toUserName: message.fromUserName,
        fromUserName: message.toUserName,
        content: "欢迎使用久坐提醒。发送“设置”可以打开个人提醒配置。"
      })
    );
  }

  if (message.msgType === "text" && message.content?.trim() === "设置") {
    await ensureUserWithSettings(message.fromUserName);

    const settingsToken = createSettingsToken(message.fromUserName, env.signingSecret);
    const settingsUrl = `${env.publicBaseUrl}/settings?token=${encodeURIComponent(
      settingsToken
    )}`;

    return xmlText(
      createTextReply({
        toUserName: message.fromUserName,
        fromUserName: message.toUserName,
        content: `点击打开久坐提醒设置：\n${settingsUrl}`
      })
    );
  }

  return xmlText(
    createTextReply({
      toUserName: message.fromUserName,
      fromUserName: message.toUserName,
      content: "发送“设置”可以打开久坐提醒配置。"
    })
  );
}
