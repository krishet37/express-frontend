const request = require('supertest');
const app = require('./server');

describe('Express Frontend', () => {
    test('GET /health returns 200', async () => {
        const res = await request(app).get('/health');
        expect(res.statusCode).toBe(200);
        expect(res.body.status).toBe('ok');
        expect(res.body.service).toBe('express-frontend');
    });

    test('GET / returns 200', async () => {
        const res = await request(app).get('/');
        expect(res.statusCode).toBe(200);
    });
});
