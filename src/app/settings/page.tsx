import { getSettingsEnv } from "@/lib/env";
import { ensureUserWithSettings, toSettingsViewModel } from "@/lib/settings";
import { verifySettingsToken } from "@/lib/wechat/crypto";

import { SettingsForm } from "./settings-form";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SettingsPageProps = {
  searchParams: Promise<{
    token?: string;
  }>;
};

function InvalidLink() {
  return (
    <main className="settings-shell">
      <section className="settings-panel">
        <p className="eyebrow">久坐提醒</p>
        <h1>设置链接无效</h1>
        <p className="muted">请回到公众号重新发送“设置”获取新的入口。</p>
      </section>
    </main>
  );
}

export default async function SettingsPage({ searchParams }: SettingsPageProps) {
  const params = await searchParams;
  const token = params.token ?? "";

  let openid: string | null = null;

  try {
    const env = getSettingsEnv();
    openid = verifySettingsToken(token, env.signingSecret);
  } catch {
    return <InvalidLink />;
  }

  if (!openid) {
    return <InvalidLink />;
  }

  const settings = await ensureUserWithSettings(openid);

  return (
    <main className="settings-shell">
      <SettingsForm token={token} initialSettings={toSettingsViewModel(settings)} />
    </main>
  );
}
