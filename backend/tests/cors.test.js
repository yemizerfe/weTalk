const test = require('node:test');
const assert = require('node:assert/strict');
const { parseAllowedOrigins, clientOrigins } = require('../src/config/cors');

test('parseAllowedOrigins trims entries and drops empty ones', () => {
  assert.deepEqual(
    parseAllowedOrigins('http://a.test, http://b.test ,, '),
    ['http://a.test', 'http://b.test'],
  );
});

test('parseAllowedOrigins strips surrounding quotes from .env values', () => {
  assert.deepEqual(parseAllowedOrigins('"http://a.test", \'http://b.test\''), [
    'http://a.test',
    'http://b.test',
  ]);
});

test('parseAllowedOrigins handles empty input', () => {
  assert.deepEqual(parseAllowedOrigins(undefined), []);
  assert.deepEqual(parseAllowedOrigins(''), []);
});

test('clientOrigins falls back to local Vite ports', () => {
  const saved = { ...process.env };
  try {
    delete process.env.CLIENT_URLS;
    delete process.env.CLIENT_URL;
    assert.deepEqual(clientOrigins(), ['http://localhost:5173', 'http://localhost:3000']);
  } finally {
    process.env = saved;
  }
});

test('CLIENT_URLS takes precedence over CLIENT_URL', () => {
  const saved = { ...process.env };
  try {
    process.env.CLIENT_URL = 'http://legacy.test';
    process.env.CLIENT_URLS = 'http://one.test,http://two.test';
    assert.deepEqual(clientOrigins(), ['http://one.test', 'http://two.test']);
    delete process.env.CLIENT_URLS;
    assert.deepEqual(clientOrigins(), ['http://legacy.test']);
  } finally {
    process.env = saved;
  }
});
