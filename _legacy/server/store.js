import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';

export function loadJson(file, fallback) {
  try {
    if (existsSync(file)) {
      return JSON.parse(readFileSync(file, 'utf8'));
    }
  } catch (e) {
    console.warn('Failed to load', file, e);
  }
  return fallback;
}

export function saveJson(file, data) {
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2));
  renameSync(tmp, file);
}
