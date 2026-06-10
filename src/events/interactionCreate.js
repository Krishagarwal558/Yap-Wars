import { Events } from "discord.js";

export function registerInteractionCreate(client, context) {
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isChatInputCommand()) {
        if (!interaction.guildId) {
          await interaction.reply({ content: "Yap Wars commands only work inside a server.", ephemeral: true });
          return;
        }

        const command = context.commands.get(interaction.commandName);

        if (!command) {
          await interaction.reply({ content: "Unknown Yap Wars command.", ephemeral: true });
          return;
        }

        const cooldown = context.cooldowns.check(command.data.name, interaction.user.id, command.cooldownSeconds);

        if (!cooldown.allowed) {
          await interaction.reply({
            content: `Slow down a little. Try again in ${cooldown.remainingSeconds}s.`,
            ephemeral: true
          });
          return;
        }

        await command.execute(interaction, context);
        return;
      }

      if (interaction.isButton() && interaction.customId.startsWith("yapwars:")) {
        await context.battleManager.handleChallengeButton(interaction);
      }
    } catch (error) {
      context.logger.error("Interaction error.", error);

      const message = "Yap Wars tripped on an unexpected error. Try again in a moment.";

      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({ content: message, ephemeral: true }).catch(() => null);
      } else {
        await interaction.reply({ content: message, ephemeral: true }).catch(() => null);
      }
    }
  });
}
