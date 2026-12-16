function readProject(row) {
  if (!row) return null;
  return { ...row, tech_stack: JSON.parse(row.tech_stack) };
}

function createProjects(db) {
  const count = db.prepare('SELECT count(*) AS total FROM projects');
  const get = db.prepare('SELECT * FROM projects WHERE id = ?');
  const insert = db.prepare(`
    INSERT INTO projects (title, description, tech_stack, link, date)
    VALUES (?, ?, ?, ?, ?) RETURNING *
  `);
  const update = db.prepare(`
    UPDATE projects SET title = ?, description = ?, tech_stack = ?, link = ?, date = ?
    WHERE id = ? RETURNING *
  `);
  const remove = db.prepare('DELETE FROM projects WHERE id = ?');
  const list = db.prepare(`
    SELECT * FROM projects AS project
    WHERE instr(casefold(project.title), ?) > 0
      AND NOT EXISTS (
        SELECT 1 FROM json_each(?) AS filter
        WHERE NOT EXISTS (
          SELECT 1 FROM json_each(project.tech_stack) AS technology
          WHERE casefold(technology.value) = filter.value
        )
      )
    ORDER BY date DESC, id DESC
  `);
  const tags = db.prepare(`
    SELECT MIN(technology.value) AS label
    FROM projects, json_each(projects.tech_stack) AS technology
    GROUP BY casefold(technology.value)
    ORDER BY casefold(technology.value)
  `);

  return {
    list(query, technologies) {
      return {
        projects: list.all(query.toLowerCase(), JSON.stringify(technologies)).map(readProject),
        technologies: tags.all().map(({ label }) => label),
        total: count.get().total,
      };
    },
    get(id) {
      return readProject(get.get(id));
    },
    add({ title, description, tech_stack, link, date }) {
      return readProject(insert.get(title, description, JSON.stringify(tech_stack), link, date));
    },
    update(id, { title, description, tech_stack, link, date }) {
      return readProject(update.get(title, description, JSON.stringify(tech_stack), link, date, id));
    },
    remove(id) {
      return remove.run(id).changes > 0;
    },
  };
}

module.exports = { createProjects };
