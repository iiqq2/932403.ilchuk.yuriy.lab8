const { openDatabase } = require('./database');
const { createProjects } = require('./models/projects');

const examples = [
  {
    title: 'Планировщик учёбы',
    description: 'Список задач для учёбы с дедлайнами, приоритетами и фильтром по предметам.',
    tech_stack: ['JavaScript', 'Node.js', 'SQLite'],
    link: '',
    date: '2026-12-10',
  },
  {
    title: 'Погодный дашборд',
    description: 'Поиск города и прогноз на несколько дней с графиком температуры.',
    tech_stack: ['JavaScript', 'CSS', 'REST API'],
    link: '',
    date: '2026-11-27',
  },
  {
    title: 'Каталог книг',
    description: 'Электронная полка с подборками, поиском по названию и отметками о прочтении.',
    tech_stack: ['HTML', 'CSS', 'JavaScript'],
    link: '',
    date: '2026-11-15',
  },
  {
    title: 'Список покупок',
    description: 'API со списком покупок, приоритетами и отметками о том, что уже куплено.',
    tech_stack: ['Node.js', 'Express', 'SQLite'],
    link: '',
    date: '2026-11-03',
  },
  {
    title: 'Заметки к лекциям',
    description: 'Хранилище конспектов с группировкой по курсам и быстрым поиском.',
    tech_stack: ['JavaScript', 'Express', 'SQLite'],
    link: '',
    date: '2026-10-19',
  },
  {
    title: 'Сайт студенческого клуба',
    description: 'Адаптивная страница клуба с расписанием встреч и формой регистрации.',
    tech_stack: ['HTML', 'CSS'],
    link: '',
    date: '2026-10-07',
  },
];

const db = openDatabase();
try {
  const projects = createProjects(db);
  const existingTitles = db.prepare('SELECT title FROM projects');
  db.exec('BEGIN IMMEDIATE');
  try {
    const titles = new Set(existingTitles.all().map(({ title }) => title));
    const missing = examples.filter(({ title }) => !titles.has(title));
    for (const example of missing) projects.add(example);
    db.exec('COMMIT');
    console.log(`Добавлено демонстрационных проектов: ${missing.length}`);
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
} finally {
  db.close();
}
