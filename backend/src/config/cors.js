/**
 * Allowed browser origins, shared by the HTTP server and Socket.IO.
 *
 * Read `CLIENT_URLS` (comma-separated) first, then `CLIENT_URL`, then the
 * local Vite ports. Quotes around values are stripped so entries copied from
 * an .env file work as written.
 */

const DEFAULT_CLIENT_URLS = 'http://localhost:5173,http://localhost:3000';

function parseAllowedOrigins(raw) {
  return String(raw ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean);
}

function clientOrigins() {
  const raw = process.env.CLIENT_URLS || process.env.CLIENT_URL || DEFAULT_CLIENT_URLS;
  return parseAllowedOrigins(raw);
}

module.exports = { parseAllowedOrigins, clientOrigins };
