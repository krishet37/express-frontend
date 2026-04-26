const express = require('express');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;
const FLASK_URL = process.env.FLASK_URL || 'http://localhost:5000';

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Home route — serves the frontend UI
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'express-frontend' });
});

// Proxy route to Flask backend
app.get('/api/data', async (req, res) => {
    try {
        const response = await axios.get(`${FLASK_URL}/api/data`);
        res.json(response.data);
    } catch (error) {
        res.status(502).json({ error: 'Could not reach Flask backend', details: error.message });
    }
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Express frontend running on http://0.0.0.0:${PORT}`);
    console.log(`🔗 Proxying API calls to Flask at ${FLASK_URL}`);
});

module.exports = app;
