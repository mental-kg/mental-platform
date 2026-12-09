import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const files = readdirSync('dist', { recursive: true });
const indexHtml = readFileSync('dist/index.html', 'utf8');
const robots = readFileSync('dist/robots.txt', 'utf8');
const reminderWorker = readFileSync('dist/reminders-sw.js', 'utf8');
assert.match(reminderWorker, /addEventListener\('push'/);
assert.match(reminderWorker, /addEventListener\('notificationclick'/);
assert.ok(files.includes('miki-192.png'), 'notification icon must ship');
// The app is closed from search engines: only the landing (mental.kg) is indexed.
// robots.txt stays open so crawlers can read the noindex tag and drop old pages.
assert.match(robots, /^User-agent: \*$/m);
assert.match(robots, /^Allow: \/$/m);
assert.doesNotMatch(robots, /^Sitemap:/m);
assert.ok(!files.includes('sitemap.xml'), 'the app must not ship a sitemap');
assert.match(indexHtml, /<meta name="robots" content="noindex, nofollow"/);
assert.match(indexHtml, /<title>[^<]+<\/title>/);
for (const tag of [
  'og:title',
  'og:description',
  'og:type',
  'og:locale',
  'og:url',
  'og:image',
]) {
  assert.match(indexHtml, new RegExp(`property="${tag}"[^>]*content="[^"]+"`));
}
assert.match(indexHtml, /name="twitter:card" content="summary_large_image"/);
assert.match(
  indexHtml,
  /property="og:image" content="https:\/\/mental\.kg\/og\/ort\.png"/,
);
if (files.includes('demo'))
  throw new Error('Legacy demo shipped in production');
const forbidden =
  /mental-practice-presentation:v1|presentation-fractions|presentation-equation|Геометрия · демо|mental-account-preview:v1|ACCOUNT_PREVIEW_STORAGE_UNAVAILABLE|saved-fractions|mental-study-plan-preview:v1|plan-fraction-theory|PLAN_STORAGE_UNAVAILABLE|mental-course-preview:v1|fraction-quarter|PREVIEW_STORAGE_UNAVAILABLE|mental-diagnostic-mock-server|test-consent-v1|ma-ort-main-demo-ru-2026|mental_auth_demo|200x30003x|mockServiceWorker|mental-demo-server|mental_demo_session|Mock Service Worker|mental-math-demo-server|mental-learning-demo|math-percent-1|ort-math-comparison-demo-01|3\/5 = 0,60|ReactQueryDevtools|Компоненты Mental Academy|Проценты без сложностей|Айжан каждый день|Демо-версия: данные вымышленные|Заполнить демо-данными/;
for (const file of files) {
  if (
    /\.(js|html)$/.test(file) &&
    readFileSync(`dist/${file}`, 'utf8').includes('miki-playground')
  )
    throw new Error(`Miki playground shipped in production: ${file}`);
  if (
    /\.(js|html)$/.test(file) &&
    forbidden.test(
      readFileSync(`dist/${file}`, 'utf8').replaceAll(
        '/mockServiceWorker.js',
        '',
      ),
    )
  )
    throw new Error(`Development-only content in production: ${file}`);
}
if (files.some((file) => file.includes('mockServiceWorker')))
  throw new Error('Mock worker shipped in production');
console.log(
  'Production isolation: no MSW worker, fixtures, mock session, devtools, or component catalogue examples.',
);
