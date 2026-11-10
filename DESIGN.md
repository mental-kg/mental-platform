---
name: 'mental'
description: 'Светлое учебное пространство на основе Uxcel с Google Sans и иконкой Кими.'
colors:
  primary: '#0593c6'
  primary-hover: '#0986b3'
  primary-foreground: '#001018'
  attention: '#d83995'
  attention-soft: '#fceaf4'
  attention-text: '#94245f'
  background: '#fcffff'
  surface-subtle: '#f5f9fa'
  foreground: '#1b1b1b'
  muted: '#f7f7f8'
  muted-foreground: '#666666'
  border: '#e8e8ed'
  control-border: '#b5b5b5'
  selection-soft: '#e9f7fc'
  selection-text: '#00668b'
  selection-border: '#79c6e2'
  success: '#278742'
  success-soft: '#e6f7eb'
  destructive: '#ff4747'
  error-text: '#b3261e'
  error-soft: '#fff0f0'
  warning-text: '#875300'
  warning-soft: '#fff5df'
  progress-track: '#f6f6f6'
  course-math: '#e2f4fb'
  course-logic: '#fceaf4'
  course-reading: '#e3f3ed'
  course-language: '#e5efff'
typography:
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
    fontSize: '13px'
    fontWeight: 600
    lineHeight: 1.4
rounded:
  surface: '12px'
  control: '8px'
  small: '6px'
  pill: '999px'
spacing:
  unit: '0.25rem'
  control-gap: '8px'
  content-gap: '16px'
  panel-inset: '20px'
  section-gap: '32px'
components:
  button-primary:
    backgroundColor: '{colors.primary}'
    textColor: '{colors.primary-foreground}'
    typography: '{typography.button}'
    rounded: '{rounded.control}'
    padding: '9px 16px'
  button-primary-hover:
    backgroundColor: '{colors.primary-hover}'
  button-outline:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    typography: '{typography.button}'
    rounded: '{rounded.control}'
    padding: '9px 16px'
  button-ghost:
    backgroundColor: 'transparent'
    textColor: '{colors.foreground}'
    typography: '{typography.button}'
    rounded: '{rounded.control}'
    padding: '9px 16px'
  text-field:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.control}'
    padding: '11px 12px'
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
  answer-option:
    backgroundColor: '{colors.background}'
    textColor: '{colors.foreground}'
    rounded: '{rounded.control}'
    padding: '14px 16px'
---

# Design System: mental

## Overview

**Creative North Star: "Понятный следующий шаг"**

Компактное учебное пространство на основе Uxcel: светлый canvas, тонкие границы, ясная иерархия и плоские действия. Sky blue направляет к действию и показывает прогресс; Hot Pink выделяет небольшие акценты внимания.

По запросу от 10.11.2026 система едина для платформы, входа и публичных пробников. Идентичность задают локальный Google Sans и предоставленная иконка Кими без wordmark. Композиция помогает выбрать материал, выполнить задание и увидеть подтверждённый результат.

**Key Characteristics:**

- Светлая основа и компактная навигация.
- Плоские поверхности с тонкими границами.
- Одна гарнитура и ясные роли цвета.
- Реальные учебные данные и доступные состояния.

CSS в `src/app/styles/tokens.css` остаётся источником истины; frontmatter — документированный снимок используемых примитивов. Общие controls реализованы в `shared/ui`, итоговые правила — в `components.css` и `redesign.css`. Состав главной описывает [surface brief](.impeccable/surfaces/src-pages-platform-home-ui-platform-home-page-tsx.md), продуктовые ограничения — [PRODUCT.md](PRODUCT.md).

## Colors

### Primary

Sky blue (`primary`) обозначает основное действие, заполнение прогресса и выбранный индикатор. `primary-foreground` задаёт тёмную подпись на насыщенной кнопке; `primary-hover` — её hover. Тёмный голубой `selection-text` используется для ссылок и текста на мягком `selection-soft`.

### Secondary

Hot Pink (`attention`) выделяет акценты внимания. Для небольших подписей на мягком розовом фоне используется `attention-text`. Светлые `course-*` различают обложки направлений.

### Tertiary

`success` и `success-soft` обозначают подтверждённый успех; `error-text` — текст и контур ошибки, `destructive` — её насыщенную заливку, `error-soft` — мягкий фон; `warning-*` — предупреждение. Цвет всегда дополняется сообщением или знаком состояния.

### Neutral

`background` задаёт белые поверхности, `surface-subtle` — тихие учебные области. `foreground` и `muted-foreground` разделяют основное и поясняющее содержание; `border` и `control-border` задают контуры.

**The Separate Roles Rule.** Выбор ответа показывает наличие выбора, а не правильность; успех появляется только после подтверждения соответствующим источником.

## Typography

Google Sans используется для заголовков, основного текста и controls, с fallback sans-serif. Локальные variable-файлы покрывают веса 400–600; искусственное начертание отключено. KaTeX сохраняет математические шрифты для формул. Источники и лицензии — [fonts.md](docs/fonts.md).

Иерархия строится размером и отступами: `headline` — заголовок главной, `title` — текущий урок, `section` — группы материалов, `body` — основной текст, `label` — подписи, `button` — действия. Метаданные компактнее основного текста. Для публичных вступлений используются адаптивные заголовки до 38px; не превращайте их в отдельную гарнитуру.

## Layout

Платформа использует боковую навигацию 216px и верхнюю панель 64px. Основные поля задаёт `clamp(24px, 3.6vw, 56px)`; главная ограничена 1350px. Боковая колонка главной — 280px, до 1300px — 260px. До 1100px sidebar становится модальным drawer, до 800px главная складывается в одну основную колонку, на узком телефоне поля — 20px.

Публичные экзамены используют собственную шапку и контейнер до 1250px. До 960px вступление и задача перестраиваются в одну колонку, карта вопросов становится мобильной. Каталог переходит от трёх к двум и затем одной колонке. Вход имеет поясняющую область рядом с формой на desktop и компактную мобильную композицию. Конкретные состав и данные остаются в документах соответствующих поверхностей.

## Elevation & Depth

Поверхности плоские; разделение задают границы и мягкие фоны. Кнопки не смещаются при нажатии. Тень `dropdown-elevation` применяется к выпадающим панелям и результатам поиска; затемнение `overlay` отделяет модальный слой. Эти расширения и короткие motion-токены записаны в `.impeccable/design.json`. Reduced motion отключает движение.

## Shapes

Карточки используют `surface`, controls — `control`, небольшие маркеры — `small`. Круги сохраняются у аватаров и radio; pill допустим для статусных меток. Основные действия имеют форму прямоугольника с мягкими углами. Тонкая граница подчёркивает структуру без объёмного нижнего края.

## Components

### Buttons

Локальный `Button` поддерживает primary, outline, ghost и destructive. Основное действие использует Sky blue и тёмную подпись. Hover меняет фон; focus остаётся видимым; disabled имеет нейтральный фон. На mobile основные controls имеют минимальную высоту 44px.

### Inputs / Fields

Локальные `Input` и `Select` используют видимые подписи, нативную семантику и связанные hint/error. Password toggle сохраняет доступное имя. Поле с ошибкой получает `aria-invalid`; focus обозначается контуром.

### Navigation

Семь маршрутов платформы сгруппированы по назначению. Активный пункт имеет мягкий голубой фон, тёмную подпись и `aria-current`. Mobile drawer удерживает фокус, закрывается по Escape и возвращает фокус к кнопке. Поиск открывает реальные материалы через существующие маршруты.

### Chips and Answers

`Chip` использует `aria-pressed`; выбранное состояние получает голубую подложку и контур. `AnswerOption` и `ChoiceCard` сохраняют нативные radio. Выбранность, ошибка и правильность ответа — разные состояния.

### Cards and Progress

`Surface` и карточки направлений используют тонкую границу и белый фон. Обложки главной строятся из текстовых символов на мягких предметных фонах. `Progress` отражает фактическое значение с доступной подписью; учебное выполнение не является прогнозом баллов. Публичный каталог переиспользует существующие обложки.

### Home variant — `/` and `/dashboard`

По отдельному запросу от 10.11.2026 главная использует scoped-вариант из `src/pages/platform-home/ui/platform-home-shell.css`. Эти правила переопределяют только главную: sidebar 224px, desktop navbar 64px, строки навигации 36px, основные карточки 24px, controls 12px и небольшие радиусы 8px. На основном голубом фоне текст белый (`#FFFFFF`) по прямому выбору пользователя. Рядом с предоставленной иконкой Кими показано `mental.kg` в Google Sans. Глобальные токены frontmatter и компоненты остальных страниц сохраняются.

Фон sidebar — `#F8F8F8`, выбранного пункта — `#EFEFEF`; активная навигация нейтральная. Девять пунктов разделены на три группы; «Сохраненные» и «Рейтинг» — согласованные disabled-заготовки. Navbar показывает поиск, подписку, фактическую серию и число завершённых уроков, пробный тест, ближайшую домашку и профиль. Мотивационная фраза, вкладки обучения, обе ссылки «Все темы» и demo-подписи на главной убраны.

Контент ограничен 1080px; правая колонка — 344px с промежутком 48px, на более узком desktop — 320px с промежутком 28px. До 800px основные колонки складываются; до 600px карточки правой колонки следуют друг за другом с полями 20px. Существующий modal drawer включается до 1100px.

Карточка серии использует реальные даты активности. Жёлтый `#EFD159` отмечает завершённые дни, синий `#4888EA` — точки активных дней показанного окна. Предоставленная молния `assets/lightning-streak.svg` переиспользована без изменений. Details раскрывают объяснение серии и ближайшие задания. Детали композиции и данных закреплены в [home surface brief](.impeccable/surfaces/src-pages-platform-home-ui-platform-home-page-tsx.md); расширение `homeSurface` в sidecar содержит scoped CSS-значения.

## Do's and Don'ts

### Do:

- Do использовать семантические токены и локальные shared/ui controls.
- Do показывать Кими без wordmark в брендовых позициях.
- Do дополнять цвет текстом, иконкой и доступной семантикой.
- Do сохранять поведение данных, таймеров и подтверждений при визуальных изменениях.

### Don't:

- Don't возвращать прежние шрифты, библиотеку mental/ui или объёмную колоду.
- Don't подменять пользовательскую палитру фирменными цветами Uxcel.
- Don't показывать учебный прогресс как прогноз или официальный балл ОРТ.
