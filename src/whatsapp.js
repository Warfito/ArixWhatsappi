const {
    default: makeWASocket,
    useMultiFileAuthState,
    DisconnectReason,
    fetchLatestBaileysVersion,
    makeCacheableSignalKeyStore
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const { Boom } = require('@hapi/boom');
const axios = require('axios');
const qrcode = require('qrcode');
require('dotenv').config();

let sock;
let io; // Socket.io instance
let qrData = null;
let connectionStatus = 'disconnected';
let webhookUrl = process.env.WEBHOOK_URL;

function setIO(socketIO) {
    io = socketIO;
}

function setWebhook(url) {
    webhookUrl = url;
    console.log('Webhook URL updated to:', webhookUrl);
}

function getWebhook() {
    return webhookUrl;
}

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('sessions');
    const { version } = await fetchLatestBaileysVersion();

    sock = makeWASocket({
        version,
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })),
        },
        printQRInTerminal: false,
        logger: pino({ level: 'silent' }),
    });

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
            qrData = await qrcode.toDataURL(qr);
            if (io) io.emit('qr', qrData);
            connectionStatus = 'connecting';
        }

        if (connection === 'close') {
            qrData = null;
            connectionStatus = 'disconnected';
            if (io) io.emit('status', 'disconnected');

            const shouldReconnect = (lastDisconnect.error instanceof Boom)
                ? lastDisconnect.error.output.statusCode !== DisconnectReason.loggedOut
                : true;

            if (shouldReconnect) {
                console.log('Reconnecting...');
                connectToWhatsApp();
            }
        } else if (connection === 'open') {
            qrData = null;
            connectionStatus = 'connected';
            console.log('WhatsApp connection opened!');
            if (io) {
                io.emit('status', 'connected');
                io.emit('qr', null);
            }
        }
    });

    sock.ev.on('messages.upsert', async (m) => {
        if (m.type === 'notify') {
            for (const msg of m.messages) {
                if (!msg.key.fromMe && msg.key.remoteJid.endsWith('@s.whatsapp.net')) {
                    try {
                        await axios.post(webhookUrl, {
                            from: msg.key.remoteJid,
                            pushName: msg.pushName,
                            message: msg.message,
                            timestamp: msg.messageTimestamp
                        });
                    } catch (err) {
                        console.error('Webhook Error:', err.message);
                    }
                }
            }
        }
    });

    return sock;
}

const sendMessage = async (jid, text) => {
    if (!sock) throw new Error('WhatsApp socket not initialized');
    return await sock.sendMessage(jid, { text });
};

const getStatus = () => ({
    status: connectionStatus,
    qr: qrData,
    webhook: webhookUrl
});

module.exports = { connectToWhatsApp, sendMessage, setIO, getStatus, setWebhook, getWebhook };
