import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../auriga-site/ui-review.html', import.meta.url), 'utf8');
const failures = [];
const expect = (condition, message) => { if (!condition) failures.push(message); };

expect(html.includes('data-testid="primary-action"'), 'primary action must keep its stable data-testid anchor');
expect(!/\.primary-action\s*\{[^}]*\bheight\s*:\s*20px/s.test(html), 'primary action still uses the defective fixed 20px height');
expect(/\.primary-action\s*\{[^}]*\bmin-height\s*:\s*44px/s.test(html), 'primary action must use min-height: 44px');
expect(/\.primary-action\s*\{[^}]*\bline-height\s*:\s*1\.2/s.test(html), 'primary action must use line-height: 1.2');
expect(/\.primary-action\s*\{[^}]*\boverflow\s*:\s*visible/s.test(html), 'primary action must not clip its label');
expect(!/\.primary-action\s*\{[^}]*font\s*:[^;}]*36px/s.test(html), 'primary action shorthand must not retain the defective 36px line-height');

if (failures.length) {
  console.error('T0-M7 UI acceptance failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log('T0-M7 UI acceptance passed: label has a 44px touch target and is not clipped.');
