
const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const placesRouter = require('./routes/places');
const routesRouter = require('./routes/routes');
const pool = require('./db');
const { bySlug } = require('./models');
const vendorAssets = require('./vendor-assets');
const { qrPath, hotelQr } = require('./hotel-qr');

const app = express();
const PORT = process.env.PORT || 3000;

app.disable('x-powered-by');
app.set('query parser', 'simple');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "base-uri 'self'; object-src 'none'"
  });
  next();
});
app.use('/api', cors());

// API достопримечательностей
app.use('/api/places', placesRouter);

// API маршрутов
app.use('/api/routes', routesRouter);

// Проверка доступности данных для путеводителя.
app.get('/api/health', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    await pool.query({ text: 'SELECT 1', query_timeout: 2500 });
    res.json({ status: 'ok', message: 'Сервер и база данных доступны' });
  } catch {
    res.status(503).json({ status: 'unavailable', message: 'База данных недоступна' });
  }
});

// Подключение Frontend
// Only approved GLBs are public. Keep the original model and review images in
// one location, without exposing .blend files or temporary preview scripts.
for (const [season, url] of [
  ['regular', '/media/models/:slug.glb'],
  ['winter', '/media/models/winter/:slug.glb']
]) {
  app.get(url, (req, res) => {
    const model = bySlug.get(req.params.slug)?.variants[season];
    if (!model) return res.sendStatus(404);
    res.type('model/gltf-binary').sendFile(model.file, { maxAge: '1h' });
  });
}
for (const [name, file] of Object.entries(vendorAssets)) {
  app.get(`/vendor/${name}`, (req, res) => res.sendFile(file, { maxAge: '1d' }));
}
app.get(`/${qrPath}`, (req, res) => res.type('image/svg+xml').send(hotelQr()));
app.use(express.static(path.join(__dirname, '../frontend')));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) console.error('Ошибка HTTP:', error.code || error.name);
  if (req.path.startsWith('/api/')) {
    const message = status === 400 ? 'Некорректный адрес запроса' : 'Не удалось обработать запрос';
    return res.status(status).json({ error: message });
  }
  res.sendStatus(status);
});

// Запуск сервера
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Сервер запущен: http://localhost:${PORT}`);
  });
}

module.exports = app;
