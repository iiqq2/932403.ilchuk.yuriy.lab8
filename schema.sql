CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 100),
  description TEXT NOT NULL CHECK (length(trim(description)) BETWEEN 1 AND 2000),
  tech_stack TEXT NOT NULL CHECK (
    json_valid(tech_stack)
    AND json_type(tech_stack) = 'array'
    AND json_array_length(tech_stack) BETWEEN 1 AND 12
  ),
  link TEXT NOT NULL DEFAULT '' CHECK (length(link) <= 500),
  date TEXT NOT NULL CHECK (
    length(date) = 10
    AND date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
    AND substr(date, 1, 4) <> '0000'
    AND date(date, '+0 days') IS NOT NULL
    AND date(date, '+0 days') = date
  )
) STRICT;

CREATE INDEX IF NOT EXISTS projects_date_id_idx ON projects (date DESC, id DESC);
