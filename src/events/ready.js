import { ActivityType, Events } from "discord.js";
import { ensureActiveSeason } from "../services/seasonService.js";

export function registerReady(client, context) {
  client.once(Events.ClientReady, async (readyClient) => {
    context.logger.info(`Logged in as ${readyClient.user.tag}.`);

    readyClient.user.setPresence({
      activities: [{ name: "ranked yapping", type: ActivityType.Competing }],
      status: "online"
    });

    for (const guild of readyClient.guilds.cache.values()) {
      await ensureActiveSeason(guild.id).catch((error) => {
        context.logger.warn(`Failed to ensure season for ${guild.id}.`, error);
      });
    }
  });
}
