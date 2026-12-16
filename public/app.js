const byId = (id) => document.getElementById(id);
const catalog = byId('projects');
const search = byId('project-search');
const filters = byId('project-filters');
const allTechnologies = byId('all-technologies');
const technologyTags = byId('technology-tags');
const message = byId('catalog-message');
const catalogAction = byId('catalog-action');
const count = byId('project-count');
const feedback = byId('feedback');
const addButton = byId('add-project');
const cardTemplate = byId('project-template');
const viewButtons = [...document.querySelectorAll('[data-view]')];

const detail = byId('project-detail');
const editor = byId('project-editor');
const editorForm = byId('editor-form');
const editorError = byId('editor-error');
const deletion = byId('project-deletion');
const deletionForm = byId('deletion-form');
const deletionError = byId('deletion-error');

const selectedTechnologies = new Map();
const dates = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
let request;
let searchTimer;
let catalogActionHandler;
let openProject;
let editedId;

async function api(path, { method = 'GET', body, signal } = {}) {
  const options = { method, signal };
  if (body) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`/api/projects${path}`, options);
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Не удалось подключиться к серверу. Проверьте, запущено ли приложение.');
  }
  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Не удалось выполнить запрос.');
  return data;
}

function renderDate(element, date) {
  element.dateTime = date;
  element.textContent = dates.format(new Date(date));
}

function renderTags(element, tags) {
  element.replaceChildren(...tags.map((tag) => {
    const item = document.createElement('li');
    item.textContent = tag;
    return item;
  }));
}

function renderProjects(projects) {
  const cards = document.createDocumentFragment();
  for (const project of projects) {
    const item = cardTemplate.content.firstElementChild.cloneNode(true);
    item.querySelector('.cover').dataset.art = ((project.id - 1) % 6) + 1;
    renderDate(item.querySelector('time'), project.date);
    const button = item.querySelector('.project-open');
    button.textContent = project.title;
    button.dataset.id = project.id;
    button.addEventListener('click', () => showDetail(project));
    item.querySelector('.project-description').textContent = project.description;
    renderTags(item.querySelector('.tags'), project.tech_stack);
    cards.append(item);
  }
  catalog.replaceChildren(cards);
}

function syncPressedFilters() {
  allTechnologies.setAttribute('aria-pressed', selectedTechnologies.size === 0);
  for (const button of technologyTags.children) {
    button.setAttribute('aria-pressed', selectedTechnologies.has(button.dataset.technology));
  }
}

function renderFilters(technologies) {
  const labels = new Map(technologies.map((tag) => [tag.toLowerCase(), tag]));
  for (const [key, label] of selectedTechnologies) {
    if (!labels.has(key)) labels.set(key, label);
  }

  const existing = [...technologyTags.children];
  const unchanged = existing.length === labels.size && existing.every(
    (button) => labels.get(button.dataset.technology) === button.textContent,
  );
  if (!unchanged) {
    const focusedKey = technologyTags.contains(document.activeElement)
      ? document.activeElement.dataset.technology
      : null;
    const buttons = [];
    for (const [key, label] of labels) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'filter';
      button.dataset.technology = key;
      button.textContent = label;
      buttons.push(button);
    }
    technologyTags.replaceChildren(...buttons);
    if (focusedKey) {
      const nextFocus = buttons.find((button) => button.dataset.technology === focusedKey);
      (nextFocus || allTechnologies).focus();
    }
  }

  filters.hidden = !labels.size;
  syncPressedFilters();
}

function showMessage(text, actionLabel, handler) {
  message.textContent = text;
  message.hidden = !text;
  catalogAction.textContent = actionLabel || '';
  catalogAction.hidden = !handler;
  catalogActionHandler = handler;
}

async function refreshCatalog() {
  clearTimeout(searchTimer);
  request?.abort();
  const controller = new AbortController();
  request = controller;
  const { signal } = controller;

  const params = new URLSearchParams();
  const query = search.value.trim();
  if (query) params.set('q', query);
  for (const tag of selectedTechnologies.values()) params.append('tech', tag);

  try {
    const { projects, technologies, total } = await api(`?${params}`, { signal });
    if (signal.aborted) return;

    count.textContent = params.size ? `${projects.length} из ${total}` : String(total);
    count.setAttribute('aria-label', `Проектов: ${count.textContent}`);
    renderFilters(technologies);
    renderProjects(projects);

    if (projects.length) {
      showMessage('');
    } else if (params.size) {
      showMessage('По заданным условиям ничего не найдено.', 'Сбросить фильтры', resetFilters);
    } else {
      showMessage('В портфолио пока нет проектов.', 'Добавить проект', () => showEditor());
    }
  } catch (error) {
    if (signal.aborted) return;
    count.replaceChildren();
    count.removeAttribute('aria-label');
    renderProjects([]);
    showMessage(error.message, 'Повторить загрузку', refreshCatalog);
  }
}

function resetFilters() {
  search.value = '';
  selectedTechnologies.clear();
  syncPressedFilters();
  search.focus();
  refreshCatalog();
}

function showDetail(project) {
  openProject = project;
  byId('detail-title').textContent = project.title;
  byId('detail-description').textContent = project.description;
  renderDate(byId('detail-date'), project.date);
  renderTags(byId('detail-tags'), project.tech_stack);

  const link = byId('detail-link');
  link.hidden = !project.link;
  if (project.link) {
    link.href = project.link;
  } else {
    link.removeAttribute('href');
  }
  detail.showModal();
}

function localDate() {
  const now = new Date();
  const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  return parts.map((part) => String(part).padStart(2, '0')).join('-');
}

function showEditor(project) {
  editorForm.reset();
  editorError.textContent = '';
  editedId = project?.id;
  byId('editor-title').textContent = project ? 'Редактировать проект' : 'Новый проект';

  const fields = editorForm.elements;
  fields.title.value = project?.title ?? '';
  fields.description.value = project?.description ?? '';
  fields.tech_stack.value = project?.tech_stack.join(', ') ?? '';
  fields.link.value = project?.link ?? '';
  fields.date.value = project?.date ?? localDate();
  editor.showModal();
}

function setFormBusy(dialog, busy) {
  dialog.setAttribute('aria-busy', busy);
  for (const button of dialog.querySelectorAll('button')) button.disabled = busy;
}

async function finishMutation(text, id) {
  const previousFocus = document.activeElement;
  await refreshCatalog();
  feedback.textContent = text;
  const card = id && catalog.querySelector(`.project-open[data-id="${id}"]`);
  if (document.activeElement === document.body || document.activeElement === previousFocus) {
    (card || search).focus();
  }
}

search.addEventListener('input', () => {
  clearTimeout(searchTimer);
  request?.abort();
  searchTimer = setTimeout(refreshCatalog, 150);
});

allTechnologies.addEventListener('click', () => {
  selectedTechnologies.clear();
  syncPressedFilters();
  refreshCatalog();
});

technologyTags.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;

  const key = button.dataset.technology;
  if (selectedTechnologies.has(key)) {
    selectedTechnologies.delete(key);
  } else {
    selectedTechnologies.set(key, button.textContent);
  }
  syncPressedFilters();
  refreshCatalog();
});

for (const button of viewButtons) {
  button.addEventListener('click', () => {
    catalog.dataset.view = button.dataset.view;
    for (const option of viewButtons) option.setAttribute('aria-pressed', option === button);
  });
}

catalogAction.addEventListener('click', () => catalogActionHandler?.());
addButton.addEventListener('click', () => showEditor());
byId('edit-project').addEventListener('click', () => showEditor(openProject));
byId('cancel-editor').addEventListener('click', () => editor.close());
byId('close-editor').addEventListener('click', () => editor.close());

byId('delete-project').addEventListener('click', () => {
  deletionError.textContent = '';
  byId('deletion-description').textContent = `Проект «${openProject.title}» будет удалён из портфолио.`;
  deletion.showModal();
});
byId('cancel-deletion').addEventListener('click', () => deletion.close());

for (const dialog of [editor, deletion]) {
  dialog.addEventListener('cancel', (event) => {
    if (dialog.getAttribute('aria-busy') === 'true') event.preventDefault();
  });
}

editorForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (editor.getAttribute('aria-busy') === 'true') return;
  const fields = new FormData(editorForm);
  const body = Object.fromEntries(fields);
  body.tech_stack = body.tech_stack.split(',').map((tag) => tag.trim()).filter(Boolean);

  editorError.textContent = '';
  setFormBusy(editor, true);
  let saved;
  try {
    saved = await api(editedId ? `/${editedId}` : '', {
      method: editedId ? 'PUT' : 'POST',
      body,
    });
  } catch (error) {
    editorError.textContent = error.message;
  } finally {
    setFormBusy(editor, false);
  }
  if (!saved) return;

  editor.close();
  if (detail.open) detail.close();
  await finishMutation(editedId ? 'Проект обновлён.' : 'Проект добавлен.', saved.id);
});

deletionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (deletion.getAttribute('aria-busy') === 'true') return;

  deletionError.textContent = '';
  setFormBusy(deletion, true);
  try {
    await api(`/${openProject.id}`, { method: 'DELETE' });
  } catch (error) {
    deletionError.textContent = error.message;
    return;
  } finally {
    setFormBusy(deletion, false);
  }

  deletion.close();
  detail.close();
  await finishMutation('Проект удалён.');
});

refreshCatalog();
