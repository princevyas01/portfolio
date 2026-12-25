import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { portfolio } from '../src/data/portfolio.js';

const root = process.cwd();
const requiredFiles = [
  'index.html',
  'package.json',
  'vite.config.js',
  'src/main.js',
  'src/style.css',
  'src/scene/createWorld.js',
  'src/scene/wildlife.js',
  'src/audio/ambientMusic.js',
  'src/ui/panels.js',
  'pro-app/index.html',
  'src/data/portfolio.js',
  'public/favicon.svg',
  'README.md',
  'START_HERE.md',
  'docs/ANTIGRAVITY_MASTER_PROMPT.md',
  'docs/ACCEPTANCE_CHECKLIST.md'
];

for (const file of requiredFiles) {
  assert.ok(existsSync(resolve(root, file)), `Missing required file: ${file}`);
}

assert.equal(portfolio.name, 'Prince Vyas', 'Portfolio owner name should be configured.');
assert.ok(portfolio.projects.length >= 2, 'At least two real projects should be listed.');
assert.ok(portfolio.certifications.length >= 5, 'Certification list should not be empty.');
assert.ok(portfolio.skills.length >= 2, 'Skill groups should be configured.');
assert.ok(portfolio.github.startsWith('https://github.com/'), 'GitHub link should be a valid HTTPS profile URL.');

for (const project of portfolio.projects) {
  assert.ok(project.title && project.description && project.category, 'Each project needs a title, category and description.');
  assert.ok(Array.isArray(project.tags) && project.tags.length > 0, `${project.title} needs tags.`);
  if (project.url) assert.ok(/^https:\/\//.test(project.url), `${project.title} URL must use HTTPS.`);
}

const html = readFileSync(resolve(root, 'index.html'), 'utf8');
for (const id of ['world', 'world-points', 'view-chooser', 'choose-pro', 'choose-creative', 'pro-view', 'story-view', 'story-content']) {
  assert.ok(html.includes(`id="${id}"`), `HTML is missing #${id}.`);
}

const world = readFileSync(resolve(root, 'src/scene/createWorld.js'), 'utf8');
const wildlife = readFileSync(resolve(root, 'src/scene/wildlife.js'), 'utf8');
const worldCombined = `${world}\n${wildlife}`;
for (const feature of ['makeCherryTree', 'makeWaterfall', 'makeBambooGrove', 'makeCrane', 'makeDuck', 'makeFrog', 'makeSquirrel', 'makeSword', 'makeTorii', 'makePagoda']) {
  assert.ok(worldCombined.includes(`function ${feature}(`) || worldCombined.includes(`const ${feature}`), `3D feature missing: ${feature}`);
}
assert.ok((world.match(/makeWaterfall\(world,/g) || []).length >= 5, 'The garden should include at least five animated waterfalls.');

console.log(`Sakura Isles validation passed: ${requiredFiles.length} required files, ${portfolio.projects.length} projects, ${portfolio.certifications.length} learning milestones, 5+ waterfalls.`);
