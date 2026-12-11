import { existsSync, readFileSync } from 'node:fs';

const files = [
  new URL('../auriga-site/index.html', import.meta.url),
  new URL('../auriga-site/hello.html', import.meta.url),
  new URL('../auriga-site/ui-review.html', import.meta.url),
  new URL('../audit.config.json', import.meta.url),
];
const missing = files.filter((file) => !existsSync(file));
if (missing.length) {
  console.error(`Missing static fixtures: ${missing.join(', ')}`);
  process.exit(1);
}
const config = JSON.parse(readFileSync(files[3], 'utf8'));
if (config.version !== 1 || !config.profiles?.fast?.length) {
  console.error('audit.config.json must define version 1 and a non-empty fast profile');
  process.exit(1);
}
console.log(`Static fixture sanity passed (${files.length} files).`);
