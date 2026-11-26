# Математика, чертежи и графики в практике

## Что изменилось

Все математические тексты проходят через `shared/ui/MathText`. Простые числа, включая `$130$` и отрицательные десятичные числа, используют шрифт интерфейса. Формулы поддерживают `$…$`, `$$…$$`, `\(…\)`, `\[…\]`; `\$` остаётся знаком доллара. Числовые дроби старого контента вроде `1/4` сохраняют математическое представление. `bigFractions` включает `\dfrac` для вариантов ответа. KaTeX остаётся с `trust: false`, ограничением размера/раскрытия макросов и безопасным текстовым fallback. Шрифты Main Regular и Math Italic предзагружаются локально через Vite.

`GeometryFigure`, `InteractiveGraph` и `StepExplanation` доступны из `@/shared/ui`; тяжёлые реализации загружаются через React.lazy. `MathExpression` сохранён как совместимый адаптер к единому рендереру. Визуальные компоненты находятся в shared/ui, а не в новом слое components: это соответствует FSD проекта.

## Как добавить чертёж и шаги к задаче

1. Добавьте `figure` к вопросу. Имена точек используются в отрезках и углах; координаты — пары `[x,y]`, ось Y направлена вверх. Все ссылки должны указывать на существующие точки.
2. Разбор и ответ передавайте в `review` после проверки ответа. Там можно добавить `steps` и расширенный `figure`, например с вспомогательными линиями. На экране вопроса показывается только `question.figure`.
3. В `steps[].figure` перечислите появляющиеся (`show`), выделяемые (`highlight`) и приглушённые (`dim`) элементы. Подписи меняются через `labels`. Состояние на шаге N складывается из шагов 1…N; возврат назад восстанавливает прежнее состояние.
4. Элемент из любого `show` скрыт до своего первого появления. Остальные элементы видимы сразу. Позднее `dim` снимает прежнее выделение; позднее `highlight` снимает приглушение. Без `steps` текст explanation разбивается по строкам, сохраняя многострочные формулы целиком.
5. Ссылки `[[A]]`, `[[seg-AB]]`, `[[AB]]`, `[[угол C]]`, `[[угол ACB]]` подсвечивают соответствующий элемент при наведении, фокусе или нажатии. Кнопка чертежа открывает полноэкранный просмотр: масштаб кнопками, колесом и pinch; перемещение перетаскиванием.

Пример дополнительных полей (объединить с существующим вопросом и серверным review):

```json
{
  "figure": {
    "points": { "A": [0, 0], "B": [6, 0], "C": [6, 7.15] },
    "segments": [
      { "from": "A", "to": "B" },
      { "from": "B", "to": "C" },
      { "from": "C", "to": "A" }
    ],
    "angles": [
      {
        "id": "angleA",
        "at": "A",
        "from": "B",
        "to": "C",
        "label": "$50^\\circ$"
      },
      { "id": "angleB", "at": "B", "from": "A", "to": "C", "right": true },
      { "id": "angleC", "at": "C", "from": "A", "to": "B", "label": "?" }
    ],
    "notToScale": true
  },
  "review": {
    "steps": [
      {
        "text": "Рассмотрим треугольник ABC.",
        "figure": { "show": ["seg-AB", "seg-BC", "seg-CA"] }
      },
      {
        "text": "[[угол B]] — прямой.",
        "figure": { "show": ["angleB"], "highlight": ["angleB"] }
      },
      {
        "text": "Сумма углов равна $180^\\circ$.",
        "figure": { "show": ["angleA"], "highlight": ["angleA", "angleB"] }
      },
      {
        "text": "[[угол C]]: $180^\\circ-50^\\circ-90^\\circ=40^\\circ$.",
        "figure": {
          "show": ["angleC"],
          "highlight": ["angleC"],
          "dim": ["angleA", "angleB"],
          "labels": { "angleC": "$40^\\circ$" }
        }
      }
    ]
  }
}
```

`review` выше — фрагмент: обычные поля `correct`, `correctOptionId`, `correctText`, `explanation`, `solution` и остальные поля контракта остаются обязательными. Не передавайте решение до ответа ученика.

Автоматические ID: точка — её имя, отрезок — `seg-AB`, угол с `from=A, at=B, to=C` — `angle-ABC`, окружность — `circle-O`, многоугольник — `poly-ABC`. Явный `id` заменяет автоматический. ID должны быть уникальны внутри чертежа. Поддерживаются `ticks: 1|2|3`, `dashed`, `right`, `polygons`, `circles` и отдельные `labels` со смещениями dx/dy в координатах SVG. Подписи принимают формулы.

## График и ограничения точки

```json
{
  "graph": {
    "x": [-3, 3],
    "y": [-1, 6],
    "functions": [
      { "fn": "x^2", "color": "accent" },
      { "fn": "4", "color": "muted" }
    ],
    "points": [{ "id": "P", "at": [1, 1], "movable": true, "onFunction": 0 }],
    "showReadout": true
  }
}
```

`onFunction` — необязательный индекс функции (с нуля). Он привязывает точку к кривой и имеет приоритет над `constrain`. `constrain: "x"` разрешает движение только по X, `"y"` — только по Y, `"none"` — свободно. Границы движения ограничены `x/y`. Неконечные значения функции отклоняются. `segments: [["P","Q"]]` соединяет точки и обновляется при движении.

Парсер допускает числа, `x`, `pi`, `e`, `+ - * / ^`, скобки, `sin`, `cos`, `tan`, `sqrt`, `abs`, `exp`, `log`, `ln`. Умножение пишется явно: `2*x`. Нет eval, new Function, доступа к свойствам, присваиваний или JavaScript. Некорректная формула показывает сообщение вместо падения страницы.

Фон графика сохраняет вертикальную прокрутку страницы; движение точки захватывает жест только на самой точке. Доступны клавиши стрелок после Tab. Цвета задаются `--geo-line`, `--geo-accent`, `--geo-fill`, `--geo-muted` и наследуют текущую тему. Reduced motion отключает рисование и пульсацию, сохраняя состояние и управление.

## Проверка

В приложении чертежи и разбор приходят из API практики. Геометрические сценарии без обращения к серверу запускаются только в браузерных тестах.

## Файлы этой доработки

- `src/shared/ui/math-text.tsx`, `math-expression.tsx`, `math-renderer.tsx`, `math-formula.tsx`, `math-reference.tsx`, `math.css`, `index.ts`.
- `src/shared/ui/geometry-figure.tsx`, `geometry-viewer.tsx`, `geometry.css`, `interactive-graph.tsx`, `interactive-graph.css`, `step-explanation.tsx`, `step-explanation.css`, `math-visuals.tsx`, `visual-canvas.tsx`.
- `src/shared/lib/math.ts`, `math-visuals/index.ts`, `graph-expression.ts`.
- `src/entities/practice/model/schema.ts`, `src/pages/platform-home/ui/account-practice.tsx`, `practice-explanation.tsx`; `src/pages/main-ort/ui/question-content.tsx`, `src/pages/diagnostic/ui/question-text.tsx`, `src/pages/course-learning/ui/course-learning-page.tsx`.
- `tests/fixtures/geometry-practice-fixture.ts`.
- `src/shared/ui/math-text.test.tsx`, `src/shared/lib/graph-expression.test.ts`, `math-visuals.test.ts`, `tests/e2e-account/platform.spec.ts`, `tests/e2e-plan/learning-path.spec.ts`, `tests/e2e/main-ort.spec.ts`, `tests/e2e/math-rendering.spec.ts`.
- `package.json`, `pnpm-lock.yaml`, `index.html`, `README.md`, `DESIGN.md`, `docs/api-contract.md`, этот документ.

Для отдельного локального запуска новых mock-задач (без изменения `.env`):

```sh

```
