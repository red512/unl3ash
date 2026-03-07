import request from 'supertest';

// Mock must be defined before require('./index') runs.
// Variables prefixed with 'mock' are accessible in jest.mock factory (jest hoisting rule).
const mockHeadObject = jest.fn();

jest.mock('@aws-sdk/client-s3', () => ({
  S3: jest.fn(() => ({ headObject: mockHeadObject })),
}));

const TEST_PORT = '3099';

describe('GET /check-file', () => {
  beforeAll(() => {
    process.env.BUCKET_NAME = 'test-bucket';
    process.env.PORT = TEST_PORT;
    // Load the app after env vars and mocks are in place.
    // --forceExit in the test script closes the server after all tests complete.
    require('./index');
  });

  beforeEach(() => {
    mockHeadObject.mockReset();
  });

  it('returns 200 on /healthz', async () => {
    const res = await request(`http://localhost:${TEST_PORT}`).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.text).toBe('ok');
  });

  it('returns 400 when fileName query param is missing', async () => {
    const res = await request(`http://localhost:${TEST_PORT}`).get('/check-file');
    expect(res.status).toBe(400);
  });

  it('returns 200 when the file exists in S3', async () => {
    mockHeadObject.mockResolvedValueOnce({});
    const res = await request(`http://localhost:${TEST_PORT}`).get('/check-file?fileName=exists.txt');
    expect(res.status).toBe(200);
    expect(res.text).toContain('exists.txt');
  });

  it('returns 404 when the file does not exist in S3', async () => {
    const notFoundErr = Object.assign(new Error('Not Found'), { name: 'NotFound' });
    mockHeadObject.mockRejectedValueOnce(notFoundErr);
    const res = await request(`http://localhost:${TEST_PORT}`).get('/check-file?fileName=missing.txt');
    expect(res.status).toBe(404);
    expect(res.text).toContain('missing.txt');
  });

  it('returns 500 on unexpected S3 error', async () => {
    mockHeadObject.mockRejectedValueOnce(new Error('S3 connection error'));
    const res = await request(`http://localhost:${TEST_PORT}`).get('/check-file?fileName=error.txt');
    expect(res.status).toBe(500);
  });
});
