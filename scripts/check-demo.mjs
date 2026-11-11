import { existsSync, readdirSync, readFileSync } from 'node:fs';
// Демо-сборка: моки обязаны быть внутри, worker лежит по /demo/, а сетевых вызовов к боевому API нет.
const out = 'dist/demo';
const files = readdirSync(out, { recursive: true }).map(String);
const text = (file) => readFileSync(`${out}/${file}`, 'utf8');
const codeFiles = files.filter((file) => /\.(js|html|css)$/.test(file));
const bundle = codeFiles.map(text).join('\n');
const fail = (message) => {
  throw new Error(`Demo build: ${message}`);
};

if (!existsSync(`${out}/index.html`)) fail('нет index.html');
if (!existsSync(`${out}/mockServiceWorker.js`))
  fail('нет mockServiceWorker.js (worker для /demo/)');
if (!text('index.html').includes('/demo/assets/'))
  fail('ассеты не на /demo/assets/ (base не задан)');
if (bundle.includes('api.mental.kg'))
  fail('в бандле есть api.mental.kg: демо не должна ходить на боевой API');
if (!bundle.includes('mockServiceWorker.js'))
  fail('в бандле не найдена регистрация worker');
if (!bundle.includes('Демо-версия: данные вымышленные'))
  fail('нет плашки демо-версии');
if (!bundle.includes('mental_demo_session'))
  fail('моки не попали в демо-бандл');

console.log(
  `Demo build ok: ${String(codeFiles.length)} файлов, моки внутри, API не вызывается, worker на /demo/.`,
);
