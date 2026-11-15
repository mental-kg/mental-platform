// Editable source for the original lesson. Run on macOS: rtk proxy node scripts/media/generate-fractions-video.mjs
// Uses the installed Russian system voice and Chromium's MP4 encoder; no remote media.
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import katex from 'katex';

const output = path.resolve('tests/fixtures/media');
const temporary = await mkdtemp(path.join(tmpdir(), 'mental-video-'));
const scenes = [
  {
    title: 'Часть целого',
    formula: String.raw`\frac{2}{8}`,
    speech:
      'Целое разделили на восемь равных частей. Возьмём две из них. Получили две восьмых. Числитель показывает, сколько частей взяли, а знаменатель — сколько их всего.',
  },
  {
    title: 'Одна доля — две записи',
    formula: String.raw`\frac{2}{8} = \frac{1}{4}`,
    speech:
      'Объединим дольки в пары. Теперь у нас четыре одинаковые группы. Закрашена одна из них. Две восьмых и одна четверть — это одна и та же доля.',
  },
  {
    title: 'Переводим в проценты',
    formula: String.raw`\frac{1}{4} = \frac{25}{100} = 25\%`,
    speech:
      'Процент — это одна сотая целого. Разделим целое на сто клеток. Четверть занимает двадцать пять клеток из ста. Поэтому одна четверть — это двадцать пять процентов.',
  },
  {
    title: 'Считаем скидку',
    formula: String.raw`800 \times \frac{1}{4} = 200 \qquad 800 - 200 = 600`,
    speech:
      'Книга стоит восемьсот сомов. Скидка двадцать пять процентов — это четверть цены, двести сомов. Вычитаем скидку из начальной цены. Получаем шестьсот сомов. Теперь попробуйте решить задачу сами.',
  },
];
for (const [index, scene] of scenes.entries()) {
  const audio = path.join(temporary, `voice-${index}`);
  execFileSync('rtk', [
    'proxy',
    'say',
    '-v',
    'Milena',
    '-r',
    '155',
    '-o',
    `${audio}.aiff`,
    scene.speech,
  ]);
  execFileSync('rtk', [
    'proxy',
    'afconvert',
    '-f',
    'm4af',
    '-d',
    'aac',
    `${audio}.aiff`,
    `${audio}.m4a`,
  ]);
  scene.audio = (await readFile(`${audio}.m4a`)).toString('base64');
}
const font = (
  await readFile('src/shared/branding/fonts/google-sans-cyrillic.woff2')
).toString('base64');
const latin = (
  await readFile('src/shared/branding/fonts/google-sans-latin.woff2')
).toString('base64');
let mathCss = await readFile('node_modules/katex/dist/katex.min.css', 'utf8');
for (const match of [...mathCss.matchAll(/url\(([^)]+)\)/g)]) {
  const file = match[1].replace(/["']/g, '');
  const data = await readFile(path.join('node_modules/katex/dist', file));
  mathCss = mathCss.replace(
    match[0],
    `url(data:font/woff2;base64,${data.toString('base64')})`,
  );
}
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 960, height: 540 },
    deviceScaleFactor: 1,
  });
  await page.setContent(
    `<style>${mathCss}@font-face{font-family:Google;src:url(data:font/woff2;base64,${font});unicode-range:U+0400-052F}@font-face{font-family:Google;src:url(data:font/woff2;base64,${latin});unicode-range:U+0000-024F}body{margin:0;background:transparent}#formula{display:inline-block;padding:12px;font-size:40px;color:#00668B}</style><div id="formula"></div>`,
  );
  for (const scene of scenes) {
    await page.locator('#formula').evaluate(
      (element, html) => {
        element.innerHTML = html;
      },
      katex.renderToString(scene.formula, { throwOnError: true, trust: false }),
    );
    await page.evaluate(() => globalThis.document.fonts.ready);
    scene.formulaImage = (
      await page.locator('#formula').screenshot({ omitBackground: true })
    ).toString('base64');
  }
  const result = await page.evaluate(async (scenes) => {
    globalThis.document.body.innerHTML =
      '<canvas width="960" height="540"></canvas>';
    const canvas = globalThis.document.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    await globalThis.document.fonts.load('500 38px Google', 'Доли и проценты');
    const audio = new globalThis.AudioContext();
    const destination = audio.createMediaStreamDestination();
    const clips = [];
    const formulas = [];
    for (const scene of scenes) {
      clips.push(
        await audio.decodeAudioData(
          Uint8Array.from(atob(scene.audio), (c) => c.charCodeAt(0)).buffer,
        ),
      );
      const image = new globalThis.Image();
      image.src = `data:image/png;base64,${scene.formulaImage}`;
      await image.decode();
      formulas.push(image);
    }
    let elapsed = 0;
    const chapters = scenes.map((scene, i) => {
      const chapter = {
        time: elapsed,
        duration: clips[i].duration + 1,
        title: scene.title,
      };
      elapsed += chapter.duration;
      return chapter;
    });
    const ease = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
    function rect(x, y, w, h, color, radius = 10) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radius);
      ctx.fill();
    }
    function draw(seconds) {
      const i = Math.max(
        0,
        chapters.findLastIndex((chapter) => seconds >= chapter.time),
      );
      const t = seconds - chapters[i].time;
      const appear = ease(t / 0.7);
      ctx.fillStyle = '#F3F8FA';
      ctx.fillRect(0, 0, 960, 540);
      ctx.fillStyle = '#1A1D1E';
      ctx.font = '500 36px Google';
      ctx.textAlign = 'center';
      ctx.fillText(scenes[i].title, 480, 66);
      ctx.globalAlpha = appear;
      if (i < 2) {
        for (let n = 0; n < 8; n++) {
          const column = n % 4,
            row = Math.floor(n / 4);
          const gap = i === 1 ? 20 * ease((t - 1) / 1.5) : 0;
          rect(
            266 + column * (106 + gap) - gap * 1.5,
            134 + row * 102,
            96,
            92,
            n % 4 === 0 ? '#0593C6' : '#DEE8ED',
          );
        }
        if (i === 1) {
          ctx.strokeStyle = '#00668B';
          ctx.lineWidth = 3;
          const group = ease((t - 1) / 1.5);
          ctx.globalAlpha = group;
          for (let n = 0; n < 4; n++) {
            ctx.beginPath();
            ctx.roundRect(260 + n * 126 - 30, 128, 108, 206, 14);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
        }
      } else if (i === 2) {
        const count = Math.min(25, Math.floor(25 * ease((t - 0.5) / 3)));
        for (let n = 0; n < 100; n++)
          rect(
            337 + (n % 10) * 29,
            104 + Math.floor(n / 10) * 25,
            24,
            20,
            n < count ? '#0593C6' : '#DEE8ED',
            3,
          );
      } else {
        const cut = ease((t - 3) / 1.5);
        for (let n = 0; n < 4; n++) {
          ctx.globalAlpha = n === 0 ? 1 - cut * 0.6 : 1;
          rect(
            226 + n * 132,
            166 - (n === 0 ? cut * 30 : 0),
            120,
            120,
            n === 0 ? '#E7BD4F' : '#0593C6',
          );
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#53636A';
        ctx.font = '400 21px Google';
        ctx.fillText('Скидка', 286, 330);
        ctx.fillText('Стоимость после скидки', 550, 330);
      }
      ctx.globalAlpha = ease((t - 0.5) / 0.8);
      const image = formulas[i];
      const scale = Math.min(1, 860 / image.width);
      ctx.drawImage(
        image,
        480 - (image.width * scale) / 2,
        378,
        image.width * scale,
        image.height * scale,
      );
      ctx.globalAlpha = 1;
      chapters.forEach((_, index) =>
        rect(
          414 + index * 36,
          508,
          26,
          4,
          index <= i ? '#0593C6' : '#D1DDE2',
          2,
        ),
      );
    }
    draw(2);
    const poster = canvas.toDataURL('image/png').split(',')[1];
    const stream = canvas.captureStream(24);
    stream.addTrack(destination.stream.getAudioTracks()[0]);
    const recorder = new globalThis.MediaRecorder(stream, {
      mimeType: 'video/mp4;codecs=avc1.42001E,mp4a.40.2',
      videoBitsPerSecond: 1600000,
      audioBitsPerSecond: 96000,
    });
    const chunks = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    const done = new Promise((resolve) => {
      recorder.onstop = resolve;
    });
    await audio.resume();
    recorder.start();
    const start = audio.currentTime + 0.15;
    clips.forEach((clip, i) => {
      const voice = audio.createBufferSource();
      voice.buffer = clip;
      voice.connect(destination);
      voice.start(start + chapters[i].time);
    });
    await new Promise((resolve) => {
      function tick() {
        const t = Math.max(0, audio.currentTime - start);
        draw(Math.min(t, elapsed - 0.01));
        if (t < elapsed) globalThis.requestAnimationFrame(tick);
        else resolve();
      }
      tick();
    });
    recorder.stop();
    await done;
    stream.getTracks().forEach((track) => track.stop());
    await audio.close();
    const blob = new Blob(chunks, { type: 'video/mp4' });
    const base64 = await new Promise((resolve) => {
      const reader = new globalThis.FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(blob);
    });
    return { base64, poster, chapters, duration: elapsed };
  }, scenes);
  const recording = path.join(temporary, 'recording.mp4');
  const finalized = path.join(temporary, 'finalized.mp4');
  await writeFile(recording, Buffer.from(result.base64, 'base64'));
  const finalDuration = Number(
    execFileSync(
      'rtk',
      [
        'proxy',
        'swift',
        'scripts/media/finalize-video.swift',
        recording,
        finalized,
      ],
      { encoding: 'utf8' },
    ).trim(),
  );
  await writeFile(
    path.join(output, 'fractions.mp4'),
    await readFile(finalized),
  );
  await writeFile(
    path.join(output, 'fractions-poster.png'),
    Buffer.from(result.poster, 'base64'),
  );
  const stamp = (seconds) =>
    new Date(seconds * 1000).toISOString().slice(11, 23);
  const cues = result.chapters.flatMap((chapter, index) => {
    const sentences = scenes[index].speech
      .match(/[^.!?]+[.!?]/g)
      .map((value) => value.trim());
    const length = sentences.reduce(
      (sum, sentence) => sum + sentence.length,
      0,
    );
    let cursor = chapter.time;
    return sentences.map((sentence) => {
      const start = cursor;
      cursor += ((chapter.duration - 0.5) * sentence.length) / length;
      return `${stamp(start)} --> ${stamp(cursor)}\n${sentence}\n`;
    });
  });
  await writeFile(
    path.join(output, 'fractions-ru.vtt'),
    `WEBVTT\n\n${cues.join('\n')}`,
  );
  await writeFile(
    path.join(output, 'fractions.json'),
    JSON.stringify(
      {
        duration: finalDuration,
        // Land after the 0.15s lead-in and 1.3s diagram/formula entrance.
        chapters: result.chapters.map(({ time, title }, index) => ({
          time: index === 0 ? 0 : Math.ceil((time + 1.5) * 10) / 10,
          title,
        })),
        transcript: scenes.map((scene) => scene.speech).join('\n\n'),
      },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `Created ${finalDuration.toFixed(1)}s MP4 with Russian narration, captions and four chapters in ${output}`,
  );
} finally {
  await browser.close();
}
