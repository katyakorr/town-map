const { Client, Pool } = require('pg');
const fs = require('fs');
require('dotenv').config();

function cleanConnectionString(raw) {
  if (!raw) return raw;
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Проверьте формат DATABASE_URL');
  }
  // pg отдаёт настройкам из URL приоритет над параметрами пула.
  for (const key of ['ssl', 'sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'sslnegotiation', 'uselibpqcompat']) {
    url.searchParams.delete(key);
  }
  return url.toString();
}

const connectionString = cleanConnectionString(process.env.DATABASE_URL);
// Используем тот же разбор адреса, что и при подключении, включая PGHOST и ?host=.
const { host } = new Client({ connectionString, ssl: false });
const isLocal = host.startsWith('/') || ['localhost', '127.0.0.1', '::1'].includes(host.toLowerCase());
const useSsl = !isLocal || process.env.DB_SSL?.toLowerCase() === 'true' || Boolean(process.env.DB_CA_PATH);
const ssl = useSsl ? { rejectUnauthorized: true } : false;
if (useSsl && process.env.DB_CA_PATH) {
  try {
    ssl.ca = fs.readFileSync(process.env.DB_CA_PATH, 'utf8');
  } catch {
    throw new Error('Не удалось прочитать сертификат PostgreSQL из DB_CA_PATH');
  }
}

const pool = new Pool({
  connectionString,
  ssl,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  statement_timeout: 5000,
  keepAlive: true
});

// Облачные БД сами обрывают простаивающие соединения. Без этого обработчика процесс падает.
pool.on('error', err => console.error('Соединение с PostgreSQL оборвано:', err.code || err.name));

// Проверка подключения к базе данных
pool.connect()
  .then(client => {
    console.log('PostgreSQL: подключение успешно!');
    client.release();
  })
  .catch(error => {
    console.error('Ошибка подключения к PostgreSQL:', error.code || error.name,
      host.toLowerCase().endsWith('.aivencloud.com') && !process.env.DB_CA_PATH
        ? 'Укажите путь к сертификату проекта Aiven в DB_CA_PATH.'
        : '');
  });

module.exports = pool;
