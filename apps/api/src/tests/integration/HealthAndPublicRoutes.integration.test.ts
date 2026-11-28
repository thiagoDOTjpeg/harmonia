import request from 'supertest';

// Set secrets before loading app
process.env.AES_SECRET = Buffer.alloc(32, 1).toString('base64');
process.env.JWT_SECRET = 'test-jwt-secret-for-integration-tests';

jest.mock('@/infrastructure/db/redis/client', () => ({
  RedisInstance: {
    getInstance: jest.fn().mockReturnValue({
      getRedis: jest.fn().mockReturnValue({
        on: jest.fn(),
        connect: jest.fn().mockResolvedValue(undefined),
      }),
    }),
  },
}));

import app from '@/main/app';

describe('Integration: Health and Public Routes', () => {
  it('GET /health should return status ok with timestamp and request-id header', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      timestamp: expect.any(String),
    });
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('GET / should return status online and version 1.0.0', async () => {
    const res = await request(app).get('/');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'online',
      version: '1.0.0',
    });
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('GET /non-existent-route should return 404 handled gracefully', async () => {
    const res = await request(app).get('/non-existent-route');

    expect(res.status).toBe(404);
  });
});
