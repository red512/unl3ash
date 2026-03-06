import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/*.test.ts'],
  collectCoverageFrom: ['*.ts', '!jest.config.ts'],
  coverageDirectory: 'coverage',
};

export default config;
