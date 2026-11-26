---
name: 'mental'
description: 'Учебное пространство с компоновкой Uxcel и оформлением консультации mental.kg.'
colors:
  primary: '#0593c6'
  primary-hover: '#0986b3'
  primary-foreground: '#ffffff'
  attention: '#d83995'
  action: '#d0348e'
  action-hover: '#c32b83'
  action-pressed: '#ac2372'
  disabled-surface: '#e8edef'
  attention-foreground: '#ffffff'
  attention-soft: '#fceaf4'
  attention-text: '#94245f'
  background: '#fcffff'
  surface-subtle: '#f3f7f9'
  foreground: '#071e33'
  muted: '#f0f5f7'
  muted-foreground: '#596775'
  border: '#dfe6eb'
  control-border: '#c9d5dd'
  selection-soft: '#e8f7fc'
  selection-text: '#086581'
  selection-border: '#7fcbe4'
  success: '#278742'
  success-soft: '#e6f7eb'
  destructive: '#ff4747'
  destructive-foreground: '#ffffff'
  error-text: '#b3261e'
  error-soft: '#fff0f0'
  warning-text: '#875300'
  warning-soft: '#fff5df'
  progress-track: '#e9eef1'
  course-math: '#e2f4fb'
  course-logic: '#fceaf4'
  course-reading: '#e3f3ed'
  course-language: '#e5efff'
  home-art-stage: '#f3f7f9'
  illustration-outline: '#202124'
  illustration-sky-soft: '#ddf2fa'
  illustration-yellow: '#f7d861'
  illustration-green: '#b5dfcc'
  illustration-pink: '#eca8ce'
  courses-selection: '#efeff0'
  courses-selection-border: '#d8d8dc'
  courses-illustration-outline: '#17191f'
  courses-illustration-yellow: '#f9df51'
  courses-illustration-blue: '#2c89f4'
  courses-illustration-purple: '#9b7af5'
  courses-illustration-red: '#ed525d'
  courses-illustration-teal: '#20c6bd'
typography:
  lesson-question:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: 'clamp(24px, 2.1vw, 30px)'
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: '-0.02em'
  lesson-answer:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '17px'
    fontWeight: 400
    lineHeight: 1.5
  lesson-theory:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '19px'
    fontWeight: 400
    lineHeight: 1.7
  course-detail-headline:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: 'clamp(30px, 2.8vw, 40px)'
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: '-0.025em'
  course-detail-lead:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '18px'
    fontWeight: 400
    lineHeight: 1.6
  course-detail-section:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '23px'
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: '-0.015em'
  course-detail-about:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '17px'
    fontWeight: 400
    lineHeight: 1.7
  courses-headline:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '32px'
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: '-0.025em'
  courses-intro:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '17px'
    fontWeight: 400
    lineHeight: 1.5
  courses-card-title:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '18px'
    fontWeight: 600
    lineHeight: 1.35
  courses-description:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '14px'
    fontWeight: 400
    lineHeight: 1.6
  courses-footer:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '13px'
    fontWeight: 400
  courses-kind:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '11px'
    fontWeight: 500
    letterSpacing: '0.04em'
  home-exam-kind:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '11px'
    fontWeight: 600
    letterSpacing: '0.06em'
  home-headline:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '24px'
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: '-0.025em'
  headline:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: 'clamp(25px, 2.25vw, 32px)'
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: '-0.025em'
  title:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '21px'
    fontWeight: 600
    lineHeight: 1.3
  section:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '18px'
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: '-0.015em'
  body:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '14px'
    fontWeight: 400
  label:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '13px'
    fontWeight: 600
  button:
    fontFamily: "'Google Sans', sans-serif"
    fontSize: '15px'
    fontWeight: 500
    lineHeight: 1.4
rounded:
  lesson-surface: '24px'
  lesson-control: '12px'
  courses-card: '24px'
  courses-control: '12px'
  courses-category: '10px'
  courses-notice: '16px'
  home-surface: '24px'
  home-control: '12px'
  surface: '12px'
  control: '8px'
  field: '14px'
  small: '6px'
  pill: '999px'
spacing:
  unit: '0.25rem'
  control-gap: '8px'
  content-gap: '16px'
  panel-inset: '20px'
  workspace-inset: '30px'
  section-gap: '32px'
components:
  platform-sidebar:
    width: '257px'
  platform-workspace:
    padding: '{spacing.workspace-inset}'
  button-primary:
    backgroundColor: '{colors.action}'
    textColor: '{colors.primary-foreground}'
    typography: '{typography.button}'
    rounded: '{rounded.pill}'
    padding: '10px 20px'
  button-primary-hover:
    backgroundColor: '{colors.action-hover}'
  button-primary-pressed:
    backgroundColor: '{colors.action-pressed}'
  text-selection:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-foreground}'
  button-outline:
    backgroundColor: '{colors.background}'
    textColor: '{colors.selection-text}'
    typography: '{typography.button}'
    rounded: '{rounded.pill}'
    padding: '10px 20px'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.selection-text}'
    typography: '{typography.button}'
    rounded: '{rounded.pill}'
    padding: '10px 20px'
  text-field:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.field}'
    padding: '12px 16px'
  chip:
    backgroundColor: '{colors.background}'
    textColor: '{colors.muted-foreground}'
    rounded: '{rounded.control}'
    padding: '8px 12px'
  chip-selected:
    backgroundColor: '{colors.selection-soft}'
    textColor: '{colors.selection-text}'
  card:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.surface}'
  navigation-selected:
    backgroundColor: '{colors.selection-soft}'
    textColor: '{colors.selection-text}'
    rounded: '{rounded.control}'
    padding: '10px 12px'
  home-art-stage:
    backgroundColor: '{colors.home-art-stage}'
    rounded: '{rounded.home-control}'
  home-card:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.home-surface}'
  home-empty-state:
    rounded: '{rounded.home-surface}'
  home-direction-art:
    width: '240px'
    height: '180px'
  courses-card:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.courses-card}'
    padding: '8px'
  courses-art:
    backgroundColor: '{colors.muted}'
    rounded: '{rounded.courses-control}'
  courses-category:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.courses-category}'
    padding: '8px 13px'
  courses-category-selected:
    backgroundColor: '{colors.courses-selection}'
  courses-notice:
    rounded: '{rounded.courses-notice}'
    padding: '{spacing.panel-inset}'
  course-learning-card:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.courses-card}'
    padding: '8px'
  course-preparation-card:
    rounded: '{rounded.courses-card}'
    padding: '22px 20px'
  course-share-button:
    rounded: '{rounded.courses-control}'
    width: '44px'
    height: '44px'
  lesson-option:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    typography: '{typography.lesson-answer}'
    rounded: '{rounded.field}'
    padding: '18px 22px'
  lesson-visual:
    backgroundColor: '{colors.muted}'
    rounded: '{rounded.lesson-surface}'
  lesson-dialog:
    backgroundColor: '{colors.background}'
    rounded: '{rounded.lesson-surface}'
    padding: '28px'
  lesson-button:
    rounded: '{rounded.pill}'
    height: '56px'
    padding: '10px 20px'
  answer-option:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.field}'
    padding: '14px 20px'
---

# Design System: mental

## Overview

**Creative North Star: "Понятный следующий шаг"**

Компактное учебное пространство с белой основой, прохладными нейтральными подложками и ясной иерархией. На платформе, входе и пробниках оформление следует консультации mental.kg: розовые кнопки-капсулы, голубой прогресс, просторные поля и варианты ответа с нижней кромкой. Компоновка кабинета использует референс Uxcel. [Консультация](https://mental.kg/ru/consultation) · [Компоновка кабинета](https://mobbin.com/screens/68933767-f763-41a5-94ed-967cadaac831)

По запросу от 10.11.2026 система едина для платформы, входа и публичных пробников. Идентичность задают локальный Google Sans и предоставленная иконка Мики без wordmark. Композиция помогает выбрать материал, выполнить задание и увидеть подтверждённый результат.

**Key Characteristics:**

- Светлая основа и компактная навигация.
- Плоские поверхности с тонкими границами.
- Одна гарнитура и ясные роли цвета.
- Реальные учебные данные и доступные состояния.

CSS в `src/app/styles/tokens.css` остаётся источником истины общих UI-токенов; локальные параметры главной находятся в `src/pages/platform-home/ui/account-home.css`, каталога — в `src/pages/platform-home/ui/account-courses.css`, детальной страницы — в `src/pages/platform-home/ui/course-detail.css`, занятий курса — в `src/pages/course-learning/ui/course-learning.css`, палитра рисунков — в `src/shared/illustrations/*.svg`. Frontmatter — документированный снимок этих используемых примитивов. Общие controls реализованы в `shared/ui`, итоговые правила — в `components.css` и `redesign.css`. Состав главной описан в [документации кабинета](docs/platform-account.md), продуктовые ограничения — [PRODUCT.md](PRODUCT.md).

## Colors

### Primary

Sky blue `#0593C6` (`primary`) используется для заполнения прогресса и индикаторов выбора. Выделение текста браузером (`::selection`) использует `primary` и белый `primary-foreground`. Тёмный голубой `selection-text` используется для ссылок, фокуса и текста на мягком `selection-soft`.

### Secondary

Hot Pink `#D83995` (`attention`) выделяет состояния, требующие внимания, например значок таймера в последнюю минуту раздела ОРТ. Основная кнопка использует близкий оттенок `#D0348E` (`action`) для контраста 4,6:1 с белой подписью. Состояния наведения и нажатия используют оттенки консультации `#C32B83` и `#AC2372`. Для текста на мягком розовом фоне используется `attention-text`. Светлые `course-math`, `course-logic`, `course-reading`, `course-language` используются для учебных обложек. Главная аккаунта использует нейтральный `home-art-stage` и предметные SVG.

Дополнительные `illustration-*` принадлежат только рисункам: тёмный контур, светлый голубой, жёлтый, зелёный и розовый. Они сочетаются с `primary` и `background` внутри SVG и не создают новых вариантов кнопок или статусов.

Каталог использует отдельные `courses-illustration-*`: тёмный контур и насыщенные жёлтый, синий, фиолетовый, красный и бирюзовый внутри новых SVG. Эта палитра рисунков сохраняет визуальный характер выбранного референса; цвета controls и общей брендовой системы не меняются.

### Tertiary

`success` и `success-soft` обозначают подтверждённый успех. `error-text` задаёт текст и контур ошибки, `error-soft` — её мягкую подложку. Опасное действие использует `destructive` и белый `destructive-foreground`. `warning-*` задаёт оформление предупреждения. Цвет дополняется сообщением или знаком состояния.

### Neutral

`background` задаёт белые поверхности, `surface-subtle` — тихие учебные области. `foreground` и `muted-foreground` разделяют основное и поясняющее содержание; `border` и `control-border` задают контуры.

Категории каталога выбираются нейтральной подложкой `courses-selection` и границей `courses-selection-border`; арт-панели каталога используют `muted`. Эти значения локальны для каталога.

На всех насыщенных заливках подписи и иконки белые (`#FFFFFF`) в обеих темах. Фон, контур и состояние при наведении используют один акцент.

**The Separate Roles Rule.** Выбор ответа показывает наличие выбора, а не правильность; успех появляется только после подтверждения соответствующим источником.

## Typography

Google Sans используется для заголовков, основного текста и controls, с fallback sans-serif. Локальные variable-файлы покрывают веса 400–600; искусственное начертание отключено. KaTeX сохраняет математические шрифты для формул. Источники и лицензии — [fonts.md](docs/fonts.md).

Иерархия строится размером и отступами: `home-headline` — приветствие главной аккаунта (на телефоне 23px), `headline` — крупные учебные заголовки, `title` — текущий урок, `section` — группы материалов, `body` — основной текст, `label` — подписи, `button` — действия. Метаданные компактнее основного текста. Для публичных вступлений используются адаптивные заголовки до 38px; не превращайте их в отдельную гарнитуру.

Каталог использует роли `courses-headline`, `courses-intro`, `courses-card-title`, `courses-description`, `courses-footer` и `courses-kind`. На телефоне заголовок и вступление уменьшаются до 28px и 15px; подпись типа остаётся uppercase. Минимальная высота описания карточки 4.8em выравнивает нижние строки без сокращения текста.

Детальная страница использует `course-detail-headline`, `course-detail-lead`, `course-detail-section` и `course-detail-about`. Основной заголовок достигает 40px, при 1101–1300px равен 32px, на телефоне — 30px. На телефоне вступление и основной текст — 16px, заголовки секций — 22px. Текст описания ограничен 68ch.

## Layout

Платформа использует общую оболочку из `src/app/layout/platform-layout.tsx`, навигацию из `features/platform-navigation` и стили `src/app/styles/platform-shell.css`. Ширина desktop sidebar задаётся `platform-sidebar`, поля navbar и содержимого — `workspace-inset`. Контент занимает доступную ширину без прежнего max-width; формы сохраняют внутреннее ограничение для читаемости. До 1100px sidebar становится модальным drawer. Правая колонка главной имеет ширину 340–400px и промежуток 30px от основной. При ширине 1101–1300px диапазон колонки составляет 320–360px, а промежуток — 24px. До 900px блоки подготовки идут после основного содержимого, до 600px складываются в одну колонку. Сетка направлений содержит три колонки на широком экране, две на компактном desktop и телефоне шире 390px, одну при ширине не больше 390px. Поля содержимого сохраняются и на телефоне.

Общая оболочка действует на страницах кабинета и доступных пробниках для вошедшего ученика. Гостевые страницы используют публичную шапку и контейнер. У обычного вопроса пробника колонка до 640px, чтение на широком экране располагается рядом с вопросом. До 640px вступление, чтение и действия под вопросом складываются в одну колонку. Каталог переходит от трёх к двум и затем одной колонке. На входе панель до 440px центрируется в области высотой от 100dvh с полями 40px по вертикали и 20px по горизонтали. После центрированной иконки Мики и заголовка идут подписанные поля, основная кнопка и ссылки.

Библиотека использует общую оболочку. Карточки распределяются по доступной ширине, а на узком экране следуют в одну колонку.

Учебный маршрут `/lessons/:lessonId` проверяет сессию и открывается без боковой навигации. Он показывает серверную теорию, вопросы и подтверждённый итог. Тексты чтения прокручиваются внутри занятия.

## Elevation & Depth

Поверхности разделены границами и мягкими фонами. У основной карточки главной два статичных фоновых слоя с тонким контуром. При нажатии основная кнопка смещается на 1px, вариант ответа с нижней кромкой — на 2px. Reduced motion отключает эти смещения. Тень `dropdown-elevation` применяется к выпадающим панелям и результатам поиска. Затемнение `overlay` отделяет модальный слой.

На карте объём обозначает возможность нажать на узел. Основные действия внутри занятий используют розовую кнопку из «Практики». Анимация учитывает системную настройку уменьшенного движения.

## Shapes

На учебной карте лицевая сторона узла — эллипс 70 × 57 px с нижней кромкой 8 px. На телефоне размеры составляют 62 × 51 px и 7 px. Карточка открывается под выбранным узлом на обоих экранах. План дня и прогноз используют плоские поверхности.

Общие карточки используют `surface`, компактные элементы навигации — `control`, небольшие маркеры — `small`. Для кнопок используется `pill`, для полей и вариантов ответа — `field`. На главной `home-surface` применяется к карточкам, `home-control` — к арт-подложкам. Нижнюю кромку варианта ответа задаёт рамка 4px. Статичные нижние слои основной карточки и мягкая голубая полоса под её рисунком следуют референсу главной.

В каталоге карточки и пустые состояния имеют радиус 24px, арт-подложки — 12px, кнопки категорий — 10px, сообщения об ошибке — 16px. Внутренняя ссылка карточки имеет радиус 16px.

## Components

### Buttons

Локальный `Button` поддерживает primary, outline, ghost и destructive. Основная кнопка использует `action`, `action-hover` и `action-pressed`. На насыщенных заливках подписи и иконки белые. Недоступная кнопка использует нейтральный фон `disabled-surface`. Общая высота кнопок от 48px, главные действия входа, вопроса и урока используют 56px.

### Inputs / Fields

Поля с видимой подписью имеют высоту от 52px, рамку 2px и радиус 14px. Подсказки и ошибки связаны с полем. Поле с ошибкой получает `aria-invalid`. Клавиатурный фокус обозначается контуром 3px. У переключателя видимости пароля есть доступное имя.

### Navigation

Маршруты платформы сгруппированы по назначению. Текущий пункт бокового меню имеет заливку `primary`, белую подпись и `aria-current`. Mobile drawer удерживает фокус, закрывается по Escape и возвращает фокус к кнопке. Поиск открывает опубликованные разделы банка. Загрузка, ошибка и отсутствие результатов имеют свои состояния.

### Chips and Answers

`Chip` использует `aria-pressed`. `AnswerOption` и `ChoiceCard` сохраняют нативные элементы для выбора ответа. Выбранный вариант получает мягкую голубую подложку и контур. Ошибка и подтверждённая правильность имеют свои цвета и подписи.

Курс и «Мой план» используют общий `AnswerFeedback`: «Верно!» с зелёным значком или «Не совсем» с красным, затем пояснение. Семантические пары `success/success-soft` и `error-text/error-soft` одинаковы; появление текста/значка занимает 220/350ms, верный ответ получает увеличение за 360ms, неверный — горизонтальное движение за 280ms. Reduced motion отключает движение. Сохранение и источник правильности остаются обязанностью вызывающего сценария.

Числовые выражения в учебной прозе оформляет общий `MathText` через существующий `MathExpression`/KaTeX; слова остаются обычным текстом Google Sans. Форматтер ограничен числовой арифметикой, дробями и процентами, готовые динамические формулы передаются прямо в `MathExpression`. Собственные математические шрифты и доступный MathML сохраняют прежнюю границу между текстом и формулой.

### Cards and Progress

`Surface` и карточки направлений используют тонкую границу и белый фон. Главная аккаунта использует `home-card` и `home-art-stage`. Отступ 12px вкладывает арт-подложку с радиусом 12px в карточку с радиусом 24px. История внутри главной также использует `home-surface`. `Progress` отражает фактическое значение с доступной подписью. Публичный каталог переиспользует предметные обложки.

Основная карточка главной делит рисунок и текст поровну на широком экране с внутренним отступом 24px. При 1101–1300px соотношение составляет 0.85:1.15, отступ — 14px. Арт-подложка имеет пропорцию 4:3 и минимальную высоту 240px, рисунок — максимальную ширину 240px. Розовая капсула с белой подписью занимает всю ширину текстовой части. За основной карточкой идут направления и история. На телефоне рисунок идёт перед текстом, внутренний отступ карточки — 12px, минимальная высота арт-подложки — 168px.

Прогресс основной карточки показывает долю отвеченных вопросов только при наличии разделов активной попытки и метаданных соответствующего формата: сумма `answered_count`, делённая на `question_count`, округляется до целого процента и ограничивается 100%. Это не таймер и не результат проверки; без исходных данных полоса отсутствует.

### Account streak

Блок «Серия занятий» заменяет список следующих шагов. Он переиспользует существующую молнию и показывает семь дней, начиная с локальной даты при открытии страницы; текущий день отмечен `aria-current="date"`. API серии и защиты серии пока нет: нейтральные круги не обозначают завершение, защита показана тире, а текст и раскрываемое пояснение сообщают о недоступности учёта. Числа серии, галочки и заработанные защиты не подставляются.

### Учебный путь

Для карты `/path` визуальный ориентир — учебный путь Duolingo в Mobbin. Секцию обозначает цветной баннер, выбранную тему раскрывает карточка с белой кнопкой. [Карточка урока в Duolingo](https://mobbin.com/screens/bf1baa63-a593-4155-aeb9-f027ec53355f)

На странице «Мой путь» заголовком служит тема в закреплённом баннере. При прокрутке он следует за секцией. На компьютере переключатель предмета расположен над правой колонкой с планом и прогнозом. На телефоне переключатель расположен перед картой, план и прогноз — за ней. Библиотека показывает карточки опубликованных юнитов.

Сцены Пи, Аны и Лога, Ё и Китепа загружаются по предмету. Персонаж появляется у текущей темы с противоположной стороны изгиба дорожки. Незакрытые материалы в библиотеке показаны с серой сценой на паузе. Ключи и цвета узлов приходят из программы. На цветном баннере и в открытой цветной карточке текст белый. Подложка сохраняет оттенок темы и обеспечивает контраст букв. Белая кнопка с цветной подписью сохраняет белую заливку при наведении и нажатии.

Занятия пути используют шапку, варианты ответа, разбор и переходы раздела «Практика». В шапке видны прогресс и серверный таймер для занятий с дедлайном. Теория показывает один материал за шаг, решение примера открывается отдельно. Кнопки перехода расположены внизу. В чтении текст занимает прокручиваемую колонку, на телефоне раскрывается над вопросом. Обратная связь появляется после квитанции, итог — после подтверждения завершения. [Реализация учебного пути](docs/learning-path.md).

### Video lessons

Общий `VideoPlayer` оформляет нативное HTML5-видео светлой рамкой с радиусом 12px и кадром 16:9. Большая круглая кнопка запуска использует основной синий; панель снизу содержит позицию, время и инструменты воспроизведения. Активные субтитры, меню скорости и текущая глава выделяются существующими семантическими токенами выбора. Hover неактивной главы использует нейтральный фон, чтобы отличаться от текущей главы. Главы — компактные кнопки с временными метками, полный текст раскрывается под ними. При ширине до 600px панель переносит controls и скрывает отдельные кнопки ±10 секунд и ползунок громкости; перемотка по шкале и mute остаются.

Видео запускается только по действию пользователя. Короткий hover запуска меняет масштаб за 180ms; reduced motion убирает переходы controls и не меняет содержание самого ролика. Ошибки загрузки, запуска и полноэкранного режима имеют текст и действие повтора или возможность продолжить в обычном режиме. Плеер ставится на паузу, когда его формат скрыт, вкладка скрыта или открыто подтверждение выхода. Состояние media не служит оформлением подтверждённого учебного результата.

В плане видео — альтернативный формат теории «Доли и проценты»: входное окно предлагает «Начать изучение» и «Смотреть видеоурок», внутри — «Интерактивно / Видео» с `aria-pressed`. Область видео ограничена 960px, заголовок — 26px (22px на телефоне). Общие Мики, Google Sans, кнопки и последовательность теории/практики сохраняются. Процент в шапке означает позицию ролика; завершение теории показывается только после явной итоговой отправки и подтверждения записи. Четыре оригинальные сцены локального ролика используют геометрические рисунки и KaTeX; это материал mock-примера, без новых глобальных цветов или отдельного узла дорожки.

### Editable illustrations

Плоские предметные рисунки имеют прозрачную монтажную область 240×180, тёмный контур 3px, круглые окончания и соединения. Именованные группы, чистые векторные формы и буквы контурами сохраняют редактирование без внешних шрифтов. Исходный набор главной содержит 14 оригинальных SVG: восемь используются главной, шесть не используются главной; резервные значки, включая `badge-first`, не означают выданные награды или подключённую серию. Существующая молния блока серии находится вне этого набора из 14 файлов. Исходники доступны через public API `shared/illustrations`, обзорный лист — [mental-illustrations.svg](docs/assets/mental-illustrations.svg), состав и назначение — [illustrations.md](docs/illustrations.md).

Каталог добавляет отдельный набор из пяти `course-*.svg`: монтажная область 240×180, контур 2.8px с круглыми окончаниями и соединениями, насыщенные плоские заливки. Его [обзорный лист](docs/assets/mental-course-illustrations.svg) отделён от исходного набора главной; вместе эти два исходных набора содержат 19 SVG. Исходный `empty-book.svg` переиспользован каталогом для дополнительных серверных разделов и пустого результата выбранной категории; инвентарь использования главной остаётся 8 из 14.

Учебное демо добавляет пять отдельных `lesson-*.svg` размером 480×320 для долей, сетки процентов и скидки. С шестью иллюстрациями кабинета это 30 SVG в `shared/illustrations`. При этом галочка завершения и знак повторения остаются inline-векторами в `lesson-art.tsx`. Учебные изображения имеют смысловые alt, поскольку помогают ответить; пояснения, варианты и итог остаются HTML. Новых UI-цветов этот набор не вводит.

Рисунок отделён от HTML-названия, счётчика и действия. Рядом с названием используется пустой alt; width/height задаются явно, пропорции самого рисунка сохраняются. Нейтральная подложка задаётся CSS. В карточке направления только рисунок поднимается на 3px при hover/focus-within; reduced motion отключает этот переход.

**The Illustration Boundary Rule.** Иллюстрация помогает узнать предмет или действие; она не подтверждает доступ, результат, достижение или прогресс аккаунта.

### Shared platform variant

По запросу от 10.11.2026 согласованная композиция главной распространяется на платформу через `src/app/styles/platform-shell.css`; страницы больше не создают собственный sidebar/navbar. Desktop navbar сохраняет высоту 64px, строки навигации — 36px, scoped-радиусы — 24px для крупных поверхностей, 12px для controls и 8px для небольших элементов. Компоненты кабинета сохраняют собственные явные радиусы. Белые подписи и иконки на голубых и розовых кнопках наследуются из общей системы. Рядом с предоставленной иконкой Мики в этой оболочке показано `mental.kg` в Google Sans.

В светлой теме фон бокового меню — `#F3F7F9`, фон текущего пункта — `#0593C6`. Ссылки, включая «Сохранённые» и «Настройки», распределены по трём группам. Верхняя панель показывает поиск и текущий статус подписки. Серия и число занятий берутся из API. «Мой прогресс» использует поля общей оболочки 30px на широком экране и 20px на телефоне.

Предложение подписки на главной использует тёмный градиент, подсветку и Мики, который смотрит на единственное действие «Оформить подписку». Белая кнопка с нижней кромкой относится к этой карточке. Срок пробного периода берётся из статуса подписки, а движение отключается в режиме reduced motion.

Главная аккаунта показывает приветствие без подзаголовка, иллюстрированное следующее действие с двумя полными статичными фоновыми слоями и три карточки направлений с раскрытием до пяти. Правая колонка содержит блок серии занятий, личную цель и карточку подписки; история расположена ниже направлений. Активная попытка и параметры форматов берутся из API, направления остаются редакционными описаниями разделов ОРТ. У отсутствующих данных и недоступных учебных разделов есть короткое объяснение и реальное следующее действие. Состав и поведение описаны в [документации кабинета](docs/platform-account.md).

Карточка серии на главной использует подтверждённую активность по дням и число дней подряд из API.

## Do's and Don'ts

### Do:

- Do использовать белые подписи и иконки на всех насыщенных заливках.
- Do использовать семантические токены и локальные shared/ui controls.
- Do показывать Мики без wordmark в брендовых позициях.
- Do дополнять цвет текстом, иконкой и доступной семантикой.
- Do сохранять поведение данных, таймеров и подтверждений при визуальных изменениях.
- Do сохранять SVG редактируемыми, а подписи и действия — отдельным HTML.

### Don't:

- Don't сочетать голубой и розовый внутри одной кнопки.
- Don't возвращать прежние шрифты, библиотеку mental/ui или интерактивную объёмную колоду; два статичных слоя основной карточки разрешены прямым референсом пользователя.
- Don't подменять пользовательскую палитру фирменными цветами Uxcel.
- Don't показывать учебный прогресс как прогноз или официальный балл ОРТ.
- Don't переносить дополнительные цвета рисунков в кнопки и статусы.

Каталог практики использует широкие карточки в одну колонку. Текст и голубое текстовое действие расположены слева, предметная иллюстрация справа. У карточки радиус 16px и граница 2px. Иллюстрации используют предоставленные SVG из набора mental-icons для семи направлений и трёх дневных целей. Короткое движение при наведении и нажатии отключается при reduced motion.

Боковая панель практики «Задания дня»: ширина 340px, граница 2px и радиус 16px, предметные иконки слева, заголовки и золотистые полосы справа. Используется существующий `--kimi-yellow`, числовой текст остаётся тёмным. На узких экранах панель идёт после каталога.

### Математика и геометрия · 12.11.2026

Простые числа используют Google Sans и tabular-nums; KaTeX предназначен для формул и имеет масштаб 1.05em. Длинные формулы прокручиваются внутри своей области. Геометрические чертежи используют SVG и семантические `--geo-line`, `--geo-accent`, `--geo-fill`, `--geo-muted`, сохраняя тему платформы. Пошаговый разбор показывает связь текста с чертежом; видимость и подписи накапливаются, переход назад восстанавливает состояние. Motion рисует новые элементы, reduced motion оставляет только смену состояния. Графики Mafs допускают перемещение точек мышью, пальцем и стрелками; прокрутка страницы за пределами точки остаётся доступна.

### Тёмная тема · 20.11.2026

По прямому запросу владельца добавлена тёмная адаптация текущей композиции. Светлая палитра остаётся прежней; `:root[data-theme="dark"]` в `tokens.css` задаёт canvas, поверхности, границы, вторичный текст, выделение и семантические статусы. Sky blue и Hot Pink сохраняют брендовые роли. Иллюстрации и Мики не инвертируются фильтром. Локальные цвета плана и оболочки переведены на токены, чтобы тема работала и в диалогах. Выбор — «Светлая», «Тёмная», «Как на устройстве» в настройках браузера ученика.
