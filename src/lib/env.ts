function readEnv(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function readPublicBaseUrl() {
  return readEnv("PUBLIC_BASE_URL").replace(/\/+$/, "");
}

export function getServerEnv() {
  return {
    databaseUrl: readEnv("DATABASE_URL", "file:./dev.db"),
    wechatToken: readEnv("WECHAT_TOKEN"),
    publicBaseUrl: readEnv("PUBLIC_BASE_URL").replace(/\/+$/, ""),
    signingSecret: readEnv("SIGNING_SECRET"),
    workerPollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS ?? "60000")
  };
}

export function getWechatCallbackEnv() {
  return {
    wechatToken: readEnv("WECHAT_TOKEN"),
    publicBaseUrl: readPublicBaseUrl(),
    signingSecret: readEnv("SIGNING_SECRET")
  };
}

export function getWechatSignatureEnv() {
  return {
    wechatToken: readEnv("WECHAT_TOKEN")
  };
}

export function getSettingsEnv() {
  return {
    signingSecret: readEnv("SIGNING_SECRET")
  };
}

export function getWorkerEnv() {
  return {
    workerPollIntervalMs: Number(process.env.WORKER_POLL_INTERVAL_MS ?? "60000"),
    workerRunOnce: process.env.WORKER_RUN_ONCE === "true"
  };
}
