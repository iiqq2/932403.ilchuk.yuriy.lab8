const path = require('node:path');
const express = require('express');
const { openDatabase } = require('./database');
const { projectsRouter } = require('./routes/projects');

function createApp(db) {
  const app = express();

  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/projects', express.json({ limit: '32kb' }), projectsRouter(db));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Маршрут не найден.' }));
  app.use(express.static(path.join(__dirname, 'public')));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Некорректный JSON.' });
    }
    if (error.status === 413) {
      return res.status(413).json({ error: 'Размер запроса превышает допустимый.' });
    }
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: 'Не удалось обработать запрос.' });
    }

    console.error(error);
    res.status(500).json({ error: 'Внутренняя ошибка сервера.' });
  });

  return app;
}

if (require.main === module) {
  const db = openDatabase();
  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '127.0.0.1';
  const server = createApp(db).listen(port, host, (error) => {
    if (error) {
      db.close();
      throw error;
    }
    console.log(`Сервер портфолио слушает ${host}, порт ${server.address().port}`);
  });
  server.once('close', () => db.close());
  const stop = () => server.close();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}

module.exports = { createApp };
