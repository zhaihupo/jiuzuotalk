import { prisma } from "../src/lib/prisma.js";
import { calculateNextReminderAt } from "../src/lib/reminders.js";
import { getWorkerEnv } from "../src/lib/env.js";
import { sendPushPlusReminder } from "../src/lib/pushplus/client.js";

const env = getWorkerEnv();
const pollIntervalMs = Number.isFinite(env.workerPollIntervalMs)
  ? env.workerPollIntervalMs
  : 60_000;

let running = false;
let stopped = false;

async function processDueReminders() {
  if (running) {
    return;
  }

  running = true;
  const now = new Date();

  try {
    const dueSettings = await prisma.reminderSettings.findMany({
      where: {
        enabled: true,
        nextReminderAt: {
          lte: now
        },
        user: {
          subscribed: true
        }
      },
      orderBy: {
        nextReminderAt: "asc"
      },
      take: 50
    });

    for (const settings of dueSettings) {
      try {
        const nextReminderAt = calculateNextReminderAt({
          enabled: settings.enabled,
          intervalMinutes: settings.intervalMinutes,
          startTime: settings.startTime,
          endTime: settings.endTime,
          from: now
        });

        if (!settings.pushplusToken) {
          await prisma.$transaction([
            prisma.reminderSettings.update({
              where: { id: settings.id },
              data: { nextReminderAt }
            }),
            prisma.pushLog.create({
              data: {
                openid: settings.openid,
                success: false,
                errorMessage: "缺少 PushPlus Token"
              }
            })
          ]);

          console.warn(
            `[worker] skipped ${settings.openid}: missing PushPlus token; next=${nextReminderAt?.toISOString() ?? "none"}`
          );
          continue;
        }

        await sendPushPlusReminder({
          token: settings.pushplusToken,
          now
        });

        await prisma.$transaction([
          prisma.reminderSettings.update({
            where: { id: settings.id },
            data: { nextReminderAt }
          }),
          prisma.pushLog.create({
            data: {
              openid: settings.openid,
              success: true
            }
          })
        ]);

        console.log(
          `[worker] pushed ${settings.openid}; next=${nextReminderAt?.toISOString() ?? "none"}`
        );
      } catch (error) {
        const retryAt = new Date(now.getTime() + Math.max(pollIntervalMs, 5 * 60_000));
        const message = error instanceof Error ? error.message : String(error);

        await prisma.$transaction([
          prisma.reminderSettings.update({
            where: { id: settings.id },
            data: { nextReminderAt: retryAt }
          }),
          prisma.pushLog.create({
            data: {
              openid: settings.openid,
              success: false,
              errorMessage: message
            }
          })
        ]);

        console.error(`[worker] failed ${settings.openid}: ${message}`);
      }
    }
  } finally {
    running = false;
  }
}

async function main() {
  console.log(`[worker] reminder worker started; interval=${pollIntervalMs}ms`);
  await processDueReminders();

  if (env.workerRunOnce) {
    console.log("[worker] run-once complete");
    await prisma.$disconnect();
    return;
  }

  const timer = setInterval(() => {
    void processDueReminders();
  }, pollIntervalMs);

  async function shutdown(signal: string) {
    if (stopped) {
      return;
    }

    stopped = true;
    clearInterval(timer);
    console.log(`[worker] received ${signal}; shutting down`);
    await prisma.$disconnect();
    process.exit(0);
  }

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
