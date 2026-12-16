const { Router } = require('express');
const { createProjects } = require('../models/projects');

function isProjectDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    return false;
  }
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function isProjectLink(value) {
  if (value === '') return true;

  try {
    const url = new URL(value);
    return /^https?:\/\//i.test(value) && ['http:', 'https:'].includes(url.protocol);
  } catch {
    return false;
  }
}

function readProjectInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Передайте данные проекта в формате JSON.' };
  }

  const { tech_stack, date } = body;
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const link = typeof body.link === 'string' ? body.link.trim() : body.link;

  if (!title || title.length > 100) return { error: 'Введите название длиной до 100 символов.' };
  if (!description || description.length > 2000) {
    return { error: 'Введите описание длиной до 2000 символов.' };
  }
  if (!Array.isArray(tech_stack) || tech_stack.length < 1 || tech_stack.length > 12) {
    return { error: 'Укажите от 1 до 12 технологий.' };
  }

  const technologies = new Map();
  for (const value of tech_stack) {
    const technology = typeof value === 'string' ? value.trim() : '';
    if (!technology || technology.length > 30 || technology.includes(',')) {
      return { error: 'Название технологии должно содержать от 1 до 30 символов без запятых.' };
    }
    const key = technology.toLowerCase();
    if (!technologies.has(key)) technologies.set(key, technology);
  }

  if (!isProjectDate(date)) return { error: 'Укажите существующую дату в формате ГГГГ-ММ-ДД.' };
  if (link !== undefined && (typeof link !== 'string' || link.length > 500 || !isProjectLink(link))) {
    return { error: 'Введите ссылку HTTP или HTTPS длиной до 500 символов.' };
  }

  return { project: { title, description, tech_stack: [...technologies.values()], link: link ?? '', date } };
}

function projectsRouter(db) {
  const router = Router();
  const projects = createProjects(db);

  router.param('id', (req, res, next, value) => {
    const id = Number(value);
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) {
      return res.status(400).json({ error: 'Некорректный идентификатор проекта.' });
    }
    req.projectId = id;
    next();
  });

  router.get('/', (req, res) => {
    const { q = '', tech = [] } = req.query;
    const technologies = Array.isArray(tech) ? tech : [tech];
    if (typeof q !== 'string' || q.length > 100 || technologies.some(
      (tag) => typeof tag !== 'string' || !tag.trim() || tag.trim().length > 30,
    )) {
      return res.status(400).json({ error: 'Некорректные параметры поиска или фильтра.' });
    }

    res.json(projects.list(q.trim(), technologies.map((tag) => tag.trim().toLowerCase())));
  });

  router.get('/:id', (req, res) => {
    const project = projects.get(req.projectId);
    if (!project) return res.status(404).json({ error: 'Проект не найден.' });
    res.json(project);
  });

  router.post('/', (req, res) => {
    const { project, error } = readProjectInput(req.body);
    if (error) return res.status(400).json({ error });

    const created = projects.add(project);
    res.location(`/api/projects/${created.id}`).status(201).json(created);
  });

  router.put('/:id', (req, res) => {
    const { project, error } = readProjectInput(req.body);
    if (error) return res.status(400).json({ error });

    const updated = projects.update(req.projectId, project);
    if (!updated) return res.status(404).json({ error: 'Проект не найден.' });
    res.json(updated);
  });

  router.delete('/:id', (req, res) => {
    if (!projects.remove(req.projectId)) return res.status(404).json({ error: 'Проект не найден.' });
    res.sendStatus(204);
  });

  return router;
}

module.exports = { projectsRouter };
