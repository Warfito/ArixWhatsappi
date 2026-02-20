const axios = require('axios');
require('dotenv').config();

const data = {
    to: "573175011823",
    message: "Ya funciono bidireccional perrito"
};

const config = {
    headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.API_KEY || 'your_secret_api_key_here'
    }
};

axios.post('http://localhost:3000/send', data, config)
    .then(res => {
        console.log('✅ Éxito:', res.data);
    })
    .catch(err => {
        console.error('❌ Error:', err.response ? err.response.data : err.message);
    });
