require('dotenv').config();
const {
    Client,
    GatewayIntentBits,
    SlashCommandBuilder,
    Routes,
    REST,
 EmbedBuilder
} = require('discord.js');


const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

const STAFF_ROLE = '1338210949089198132';
const MOD_ROLE = '1263706397967646751';

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

const claims = new Map();

console.log("Bot file loaded");

client.once('ready', async () => {
    console.log(`${client.user.tag} online`);

    const commands = [
        new SlashCommandBuilder()
            .setName('claimticket')
            .setDescription('Claim this ticket'),

        new SlashCommandBuilder()
            .setName('unclaimticket')
            .setDescription('Unclaim this ticket')
    ].map(c => c.toJSON());

    const rest = new REST({ version: '10' }).setToken(TOKEN);

    try {
        await rest.put(
            Routes.applicationCommands(CLIENT_ID),
            { body: commands }
        );

        console.log("Slash commands registered");
    } catch (err) {
        console.error("Slash command error:", err);
    }
});

async function claim(channel, member) {
    if (claims.has(channel.id)) {
        return channel.send("This ticket is already claimed.");
    }

    await channel.permissionOverwrites.edit(STAFF_ROLE, {
        SendMessages: false
    });

    await channel.permissionOverwrites.edit(MOD_ROLE, {
        SendMessages: false
    });

    await channel.permissionOverwrites.edit(member.id, {
        SendMessages: true
    });

    claims.set(channel.id, member.id);

const embed = new EmbedBuilder()
    .setTitle("Ticket Claimed")
    .setDescription(`🔒 Claimed by ${member}`)
    .setColor(0x2ecc71)
    .setTimestamp();

await channel.send({ embeds: [embed] });
}

async function unclaim(channel) {
    if (!claims.has(channel.id)) {
        return channel.send("This ticket is not claimed.");
    }

    await channel.permissionOverwrites.edit(STAFF_ROLE, {
        SendMessages: true
    });

    await channel.permissionOverwrites.edit(MOD_ROLE, {
        SendMessages: true
    });

    const claimerId = claims.get(channel.id);

    await channel.permissionOverwrites.delete(claimerId).catch(() => {});

    claims.delete(channel.id);

   const embed = new EmbedBuilder()
    .setTitle("Ticket Unclaimed")
    .setDescription("🔓 Ticket has been returned to support.")
    .setColor(0xe74c3c)
    .setTimestamp();

await channel.send({ embeds: [embed] });
}

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    if (message.content === '*claimticket') {
        await claim(message.channel, message.member);
    }

    if (message.content === '*unclaimticket') {
        await unclaim(message.channel);
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'claimticket') {
        await interaction.reply({ content: "Claiming...", ephemeral: true });
        await claim(interaction.channel, interaction.member);
    }

    if (interaction.commandName === 'unclaimticket') {
        await interaction.reply({ content: "Unclaiming...", ephemeral: true });
        await unclaim(interaction.channel);
    }
});

client.login(process.env.TOKEN)
    .then(() => console.log("Login successful"))
    .catch(err => console.error("Login failed:", err));
