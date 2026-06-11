import { describe, expect, it } from "vitest";

import { createTextReply, parseWechatMessage } from "@/lib/wechat/xml";

describe("wechat xml", () => {
  it("parses inbound text messages", () => {
    const message = parseWechatMessage(`<xml>
<ToUserName><![CDATA[gh_test]]></ToUserName>
<FromUserName><![CDATA[openid_123]]></FromUserName>
<CreateTime>1710000000</CreateTime>
<MsgType><![CDATA[text]]></MsgType>
<Content><![CDATA[设置]]></Content>
</xml>`);

    expect(message).toMatchObject({
      toUserName: "gh_test",
      fromUserName: "openid_123",
      msgType: "text",
      content: "设置"
    });
  });

  it("creates text replies for WeChat", () => {
    const reply = createTextReply({
      toUserName: "openid_123",
      fromUserName: "gh_test",
      content: "点击打开：https://example.com/settings?token=a.b"
    });

    expect(reply).toContain("<ToUserName><![CDATA[openid_123]]></ToUserName>");
    expect(reply).toContain("<FromUserName><![CDATA[gh_test]]></FromUserName>");
    expect(reply).toContain("<MsgType><![CDATA[text]]></MsgType>");
    expect(reply).toContain("https://example.com/settings?token=a.b");
  });
});
