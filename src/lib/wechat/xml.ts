import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false,
  trimValues: true
});

export type WechatInboundMessage = {
  toUserName: string;
  fromUserName: string;
  createTime?: string;
  msgType: string;
  content?: string;
  event?: string;
};

function asString(value: unknown) {
  return typeof value === "string" ? value : undefined;
}

export function parseWechatMessage(xml: string): WechatInboundMessage | null {
  const parsed = parser.parse(xml) as {
    xml?: Record<string, unknown>;
  };

  const message = parsed.xml;

  if (!message) {
    return null;
  }

  const toUserName = asString(message.ToUserName);
  const fromUserName = asString(message.FromUserName);
  const msgType = asString(message.MsgType);

  if (!toUserName || !fromUserName || !msgType) {
    return null;
  }

  return {
    toUserName,
    fromUserName,
    createTime: asString(message.CreateTime),
    msgType,
    content: asString(message.Content),
    event: asString(message.Event)
  };
}

export function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function cdata(value: string) {
  return value.replaceAll("]]>", "]]]]><![CDATA[>");
}

export function createTextReply(input: {
  toUserName: string;
  fromUserName: string;
  content: string;
}) {
  const createTime = Math.floor(Date.now() / 1000);

  return `<xml>
<ToUserName><![CDATA[${cdata(input.toUserName)}]]></ToUserName>
<FromUserName><![CDATA[${cdata(input.fromUserName)}]]></FromUserName>
<CreateTime>${createTime}</CreateTime>
<MsgType><![CDATA[text]]></MsgType>
<Content><![CDATA[${cdata(input.content)}]]></Content>
</xml>`;
}
