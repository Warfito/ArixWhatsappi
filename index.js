const connectDB = require('./src/db');
const { connectToWhatsApp } = require('./src/whatsapp');
const startServer = require('./src/api');

async function main() {
    // 1. Connect to Database (Optional but requested)
    // await connectDB(); 
    // Comentado temporalmente por si no tienes MongoDB corriendo localmente aún

    // 2. Initialize WhatsApp
    await connectToWhatsApp();

    // 3. Start API Server
    startServer();
}

main().catch(err => {
    console.error('Error starting application:', err);
});
