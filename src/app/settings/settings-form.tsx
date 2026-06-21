"use client";

import { FormEvent, useMemo, useState } from "react";

import { ALLOWED_INTERVALS } from "@/lib/reminders";
import type { SettingsViewModel } from "@/lib/settings";

type SettingsFormProps = {
  token: string;
  initialSettings: SettingsViewModel;
};

type SaveState =
  | {
      type: "idle";
      message: string;
    }
  | {
      type: "success";
      message: string;
    }
  | {
      type: "error";
      message: string;
    };

type SettingsDraft = {
  enabled: boolean;
  intervalMinutes: number;
  startTime: string;
  endTime: string;
  pushplusToken: string;
};

export function SettingsForm({ token, initialSettings }: SettingsFormProps) {
  const [enabled, setEnabled] = useState(initialSettings.enabled);
  const [intervalMinutes, setIntervalMinutes] = useState(initialSettings.intervalMinutes);
  const [startTime, setStartTime] = useState(initialSettings.startTime);
  const [endTime, setEndTime] = useState(initialSettings.endTime);
  const [pushplusToken, setPushplusToken] = useState(initialSettings.pushplusToken);
  const [nextReminderAt, setNextReminderAt] = useState(initialSettings.nextReminderAt);
  const [pending, setPending] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>({
    type: "idle",
    message: ""
  });

  const nextReminderText = useMemo(() => {
    if (!enabled) {
      return "已暂停";
    }

    if (!nextReminderAt) {
      return "等待下一次计算";
    }

    return new Intl.DateTimeFormat("zh-CN", {
      dateStyle: "medium",
      timeStyle: "short",
      hour12: false
    }).format(new Date(nextReminderAt));
  }, [enabled, nextReminderAt]);

  function getDraft(overrides: Partial<SettingsDraft> = {}): SettingsDraft {
    return {
      enabled,
      intervalMinutes,
      startTime,
      endTime,
      pushplusToken,
      ...overrides
    };
  }

  async function saveSettings(draft: SettingsDraft, successMessage = "已保存") {
    const response = await fetch("/api/settings", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        token,
        ...draft
      })
    });
    const payload = (await response.json()) as {
      error?: string;
      settings?: SettingsViewModel;
    };

    if (!response.ok || payload.error || !payload.settings) {
      throw new Error(payload.error ?? "保存失败");
    }

    setEnabled(payload.settings.enabled);
    setIntervalMinutes(payload.settings.intervalMinutes);
    setStartTime(payload.settings.startTime);
    setEndTime(payload.settings.endTime);
    setPushplusToken(payload.settings.pushplusToken);
    setNextReminderAt(payload.settings.nextReminderAt);
    setSaveState({ type: "success", message: successMessage });

    return payload.settings;
  }

  async function persistDraft(draft: SettingsDraft, successMessage?: string) {
    setPending(true);
    setSaveState({ type: "idle", message: "" });

    try {
      await saveSettings(draft, successMessage);
    } catch (error) {
      setSaveState({
        type: "error",
        message: error instanceof Error ? error.message : "保存失败"
      });
      throw error;
    } finally {
      setPending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      await persistDraft(getDraft(), "已保存");
    } catch {
      // Error state is rendered by persistDraft.
    }
  }

  async function handleEnabledChange(nextEnabled: boolean) {
    const previousEnabled = enabled;
    setEnabled(nextEnabled);

    try {
      await persistDraft(
        getDraft({ enabled: nextEnabled }),
        nextEnabled ? "已开启提醒" : "已暂停提醒"
      );
    } catch {
      setEnabled(previousEnabled);
    }
  }

  return (
    <form className="settings-panel" onSubmit={handleSubmit}>
      <header className="settings-header">
        <p className="eyebrow">久坐提醒</p>
        <h1>提醒设置</h1>
        <p className="muted">下一次：{nextReminderText}</p>
      </header>

      <label className="switch-row">
        <span>
          <strong>提醒状态</strong>
          <small>{enabled ? "开启" : "暂停"}</small>
        </span>
        <input
          checked={enabled}
          className="sr-only"
          disabled={pending}
          type="checkbox"
          onChange={(event) => void handleEnabledChange(event.target.checked)}
        />
        <span className="switch-track" aria-hidden="true">
          <span className="switch-thumb" />
        </span>
      </label>

      <fieldset className="field-group">
        <legend>提醒间隔</legend>
        <div className="segmented-control">
          {ALLOWED_INTERVALS.map((option) => (
            <button
              aria-pressed={intervalMinutes === option}
              className="segment"
              key={option}
              type="button"
              onClick={() => setIntervalMinutes(option)}
            >
              {option} 分钟
            </button>
          ))}
        </div>
      </fieldset>

      <div className="time-grid">
        <label className="field">
          <span>开始时间</span>
          <input
            required
            type="time"
            value={startTime}
            onChange={(event) => setStartTime(event.target.value)}
          />
        </label>
        <label className="field">
          <span>结束时间</span>
          <input
            required
            type="time"
            value={endTime}
            onChange={(event) => setEndTime(event.target.value)}
          />
        </label>
      </div>

      <label className="field token-field">
        <span>PushPlus Token</span>
        <input
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          placeholder="保存一次即可"
          spellCheck={false}
          type="text"
          value={pushplusToken}
          onChange={(event) => setPushplusToken(event.target.value)}
        />
      </label>

      <details className="token-help" open>
        <summary>如何获取 PushPlus Token</summary>
        <ol>
          <li>
            打开
            <a href="https://www.pushplus.plus/" rel="noreferrer" target="_blank">
              PushPlus 官网
            </a>
            ，使用微信扫码登录。
          </li>
          <li>按页面提示关注 PushPlus 公众号，并完成微信账号绑定。</li>
          <li>登录后进入“一对一推送”或“个人中心”，找到并复制你的 token。</li>
          <li>回到本页面粘贴 token，点击“保存设置”。Token 只需要保存一次。</li>
        </ol>
      </details>

      <button className="primary-button" disabled={pending} type="submit">
        {pending ? "保存中" : "保存设置"}
      </button>

      {saveState.message ? (
        <p className={`form-message ${saveState.type}`}>{saveState.message}</p>
      ) : null}
    </form>
  );
}
