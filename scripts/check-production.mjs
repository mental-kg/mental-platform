import { readdirSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const files = readdirSync('dist', { recursive: true });
const indexHtml = readFileSync('dist/index.html', 'utf8');
const robots = readFileSync('dist/robots.txt', 'utf8');
const sitemap = readFileSync('dist/sitemap.xml', 'utf8');
const reminderWorker = readFileSync('dist/reminders-sw.js', 'utf8');
assert.match(reminderWorker, /addEventListener\('push'/);
assert.match(reminderWorker, /addEventListener\('notificationclick'/);
assert.ok(files.includes('miki-192.png'), 'notification icon must ship');
assert.match(robots, /^User-agent: \*$/m);
for (const route of ['/ort', '/exams/']) {
  assert.ok(robots.includes(`Allow: ${route}\n`), `${route} must be crawlable`);
}
for (const route of [
  '/homework',
  '/assignments',
  '/practice',
  '/probniki',
  '/progress',
  '/saved',
  '/settings',
  '/premium',
  '/lessons/',
  '/login',
  '/register',
  '/dashboard',
  '/ort/start',
  '/ort/exam/',
  '/ort/result/',
]) {
  assert.ok(
    robots.includes(`Disallow: ${route}\n`),
    `${route} must be excluded`,
  );
}
assert.match(robots, /^Sitemap: https:\/\/app\.mental\.kg\/sitemap\.xml$/m);
assert.match(
  sitemap,
  /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">[\s\S]*<\/urlset>\s*$/,
);
const urls = [
  ...sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<\/url>/g),
].map((match) => match[1]);
assert.ok(urls.includes('https://app.mental.kg/ort'));
assert.equal(urls.length, (sitemap.match(/<url>/g) ?? []).length);
assert.equal(new Set(urls).size, urls.length);
for (const url of urls) {
  assert.match(url, /^https:\/\/app\.mental\.kg\/(?:ort|exams\/[a-z0-9-]+)$/);
}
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
