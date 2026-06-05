require('dotenv').config();
const {
    Client,
    GatewayIntentBits,
    SlashCommandBuilder,
    Routes,
    REST,
    EmbedBuilder
} = require('discord.js');

const fs = require('fs');

// ================= CONFIG =================

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

const STAFF_ROLE = '1338210949089198132';
const MOD_ROLE = '1263706397967646751';
const SPECIAL_USER = '981065343810273280';

const CLAIMS_FILE = './claims.json';

// ================= MEMORY =================

let claims = new Map();

if (fs.existsSync(CLAIMS_FILE)) {
    const data = JSON.parse(fs.readFileSync(CLAIMS_FILE, 'utf8'));
    claims = new Map(Object.entries(data));
}

function saveClaims() {
    const obj = Object.fromEntries(claims);
    fs.writeFileSync(CLAIMS_FILE, JSON.stringify(obj, null, 2));
}

// ================= CLIENT =================

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent
    ]
});

console.log("Bot file loaded");

// ================= HELPERS =================

function isStaff(member) {
    return member.roles.cache.has(STAFF_ROLE) || member.permissions.has('Administrator');
}

function isTicket(channel) {
    return channel.name.startsWith('ticket');
}

function isClosed(channel) {
    return channel.name.startsWith('closed');
}

// ================= CLAIM =================

async function claim(channel, member) {
    if (claims.has(channel.id)) {
        const embed = new EmbedBuilder()
            .setTitle("❌ Already Claimed")
            .setDescription("This ticket is already claimed.")
            .setColor(0xe74c3c);

        return channel.send({ embeds: [embed] });
    }

    await channel.permissionOverwrites.edit(STAFF_ROLE, { SendMessages: false });
    await channel.permissionOverwrites.edit(MOD_ROLE, { SendMessages: false });
    await channel.permissionOverwrites.edit(member.id, { SendMessages: true });

    claims.set(channel.id, member.id);
    saveClaims();

    const text = member.id === SPECIAL_USER
        ? "👑 Sir NetZ has claimed the ticket"
        : `🔒 Claimed by ${member}`;

    const embed = new EmbedBuilder()
        .setTitle("Ticket Claimed")
        .setDescription(text)
        .setColor(0x2ecc71)
        .setTimestamp();

    await channel.send({ embeds: [embed] });
}

// ================= UNCLAIM =================

async function unclaim(channel, member) {
    if (!claims.has(channel.id)) {
        const embed = new EmbedBuilder()
            .setTitle("❌ Not Claimed")
            .setDescription("This ticket is not claimed.")
            .setColor(0xe74c3c);

        return channel.send({ embeds: [embed] });
    }

    const claimerId = claims.get(channel.id);
    const isAdmin = member.permissions.has('Administrator');

    if (member.id !== claimerId && !isAdmin) {
        const embed = new EmbedBuilder()
            .setTitle("❌ No Permission")
            .setDescription("Only the claimer or an admin can unclaim this ticket.")
            .setColor(0xe74c3c);

        return channel.send({ embeds: [embed] });
    }

    await channel.permissionOverwrites.edit(STAFF_ROLE, { SendMessages: true });
    await channel.permissionOverwrites.edit(MOD_ROLE, { SendMessages: true });

    claims.delete(channel.id);
    saveClaims();

    const text = claimerId === SPECIAL_USER
        ? "👑 Sir NetZ has unclaimed the ticket"
        : "🔓 Ticket returned to support";

    const embed = new EmbedBuilder()
        .setTitle("Ticket Unclaimed")
        .setDescription(text)
        .setColor(0xe74c3c)
        .setTimestamp();

    await channel.send({ embeds: [embed] });
}

// ================= PREFIX =================

client.on('messageCreate', async (message) => {
    if (message.author.bot || !message.guild) return;

    const prefix = '*';
    if (!message.content.startsWith(prefix)) return;

    const command = message.content.slice(prefix.length).trim().toLowerCase();

    if (!isStaff(message.member)) {
        return message.channel.send({
            embeds: [new EmbedBuilder()
                .setTitle("❌ No Permission")
                .setColor(0xe74c3c)]
        });
    }

    if (isClosed(message.channel)) {
        return message.channel.send({
            embeds: [new EmbedBuilder()
                .setTitle("❌ Ticket Closed")
                .setDescription("Open the ticket first.")
                .setColor(0xe74c3c)]
        });
    }

    if (!isTicket(message.channel)) {
        return message.channel.send({
            embeds: [new EmbedBuilder()
                .setTitle("❌ Invalid Channel")
                .setDescription("Use this only in ticket channels.")
                .setColor(0xe74c3c)]
        });
    }

    if (command === 'claimticket') {
        await claim(message.channel, message.member);
    }

    if (command === 'unclaimticket') {
        await unclaim(message.channel, message.member);
    }
});

// ================= SLASH =================

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const channel = interaction.channel;

    if (!isStaff(interaction.member)) {
        return interaction.reply({
            embeds: [new EmbedBuilder()
                .setTitle("❌ No Permission")
                .setColor(0xe74c3c)],
            ephemeral: true
        });
    }

    if (isClosed(channel)) {
        return interaction.reply({
            embeds: [new EmbedBuilder()
                .setTitle("❌ Ticket Closed")
                .setColor(0xe74c3c)],
            ephemeral: true
        });
    }

    if (!isTicket(channel)) {
        return interaction.reply({
            embeds: [new EmbedBuilder()
                .setTitle("❌ Invalid Channel")
                .setColor(0xe74c3c)],
            ephemeral: true
        });
    }

    if (interaction.commandName === 'claimticket') {
        await interaction.reply({ content: "🔄 Claiming...", ephemeral: true });
        await claim(channel, interaction.member);
    }

    if (interaction.commandName === 'unclaimticket') {
        await interaction.reply({ content: "🔄 Unclaiming...", ephemeral: true });
        await unclaim(channel, interaction.member);
    }
});

// ================= SLASH REGISTER =================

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

    await rest.put(
        Routes.applicationCommands(CLIENT_ID),
        { body: commands }
    );

    console.log("Slash commands registered");
});

// ================= LOGIN =================

client.login(TOKEN)
    .then(() => console.log("Login successful"))
    .catch(console.error);
