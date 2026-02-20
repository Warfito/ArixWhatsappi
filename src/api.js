const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const { sendMessage, setIO, getStatus, setWebhook } = require('./whatsapp');
const authMiddleware = require('./middleware/auth');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Set IO in whatsapp.js
setIO(io);

// Socket events
io.on('connection', (socket) => {
    const currentStatus = getStatus();
    socket.emit('status', currentStatus.status);
    if (currentStatus.qr) socket.emit('qr', currentStatus.qr);
    socket.emit('webhook', currentStatus.webhook);
});

// API Routes
app.post('/config/webhook', async (req, res) => {
    const { webhook } = req.body;
    if (!webhook) return res.status(400).json({ error: 'Webhook URL is required' });
    setWebhook(webhook);
    io.emit('webhook', webhook);
    res.json({ success: true });
});
app.post('/send', authMiddleware, async (req, res) => {
    const { to, message } = req.body;
    if (!to || !message) {
        return res.status(400).json({ error: 'Missing parameters' });
    }
    try {
        const jid = to.includes('@s.whatsapp.net') ? to : `${to}@s.whatsapp.net`;
        await sendMessage(jid, message);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const startServer = () => {
    const port = process.env.PORT || 3000;
    server.listen(port, () => {
        console.log(`Web/API Server running on http://localhost:${port}`);
    });
};

module.exports = startServer;
