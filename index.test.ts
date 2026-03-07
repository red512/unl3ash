import request from 'supertest';

// Mock must be defined before require('./index') runs.
// Variables prefixed with 'mock' are accessible in jest.mock factory (jest hoisting rule).
const mockHeadObject = jest.fn();

jest.mock('@aws-sdk/client-s3', () => ({
  S3: jest.fn(() => ({ headObject: mockHeadObject })),
}));

const TEST_PORT = '3099';
const BASE_URL = `http://localhost:${TEST_PORT}`;

describe('unl3ash app', () => {
  beforeAll(() => {
    process.env.BUCKET_NAME = 'test-bucket';
    process.env.PORT = TEST_PORT;
    // Load the app after env vars and mocks are in place.
    // --forceExit in the test script closes the server after all tests complete.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./index');
  });

  beforeEach(() => {
    mockHeadObject.mockReset();
  });

  describe('health endpoints', () => {
    it('GET /healthz returns 200 ok', async () => {
      const res = await request(BASE_URL).get('/healthz');
      expect(res.status).toBe(200);
      expect(res.text).toBe('ok');
    });

    it('GET /readyz returns 200 ok', async () => {
      const res = await request(BASE_URL).get('/readyz');
      expect(res.status).toBe(200);
      expect(res.text).toBe('ok');
    });
  });

  describe('GET /check-file', () => {
    it('returns 400 with message when fileName param is missing', async () => {
      const res = await request(BASE_URL).get('/check-file');
      expect(res.status).toBe(400);
      expect(res.text).toContain('file name');
    });

    it('returns 200 with fileName in body when file exists in S3', async () => {
      mockHeadObject.mockResolvedValueOnce({});
      const res = await request(BASE_URL).get('/check-file?fileName=exists.txt');
      expect(res.status).toBe(200);
      expect(res.text).toContain('exists.txt');
    });

    it('returns 404 with fileName in body when file does not exist in S3', async () => {
      const notFoundErr = Object.assign(new Error('Not Found'), { name: 'NotFound' });
      mockHeadObject.mockRejectedValueOnce(notFoundErr);
      const res = await request(BASE_URL).get('/check-file?fileName=missing.txt');
      expect(res.status).toBe(404);
      expect(res.text).toContain('missing.txt');
    });

    it('returns 500 on unexpected S3 error', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      mockHeadObject.mockRejectedValueOnce(new Error('S3 connection error'));
      const res = await request(BASE_URL).get('/check-file?fileName=error.txt');
      expect(res.status).toBe(500);
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('[Error]:')
      );
      consoleSpy.mockRestore();
    });
  });
});
