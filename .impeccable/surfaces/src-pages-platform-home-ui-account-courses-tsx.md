---
version: 1
slug: src-pages-platform-home-ui-account-courses-tsx
primary_target: src/pages/platform-home/ui/account-courses.tsx
related_targets:
  - src/pages/platform-home/ui/account-courses.css
  - src/pages/platform-home/model/course-catalog.ts
  - src/shared/illustrations/index.ts
---

# Courses catalogue

Mode: Operate. User-selected screenshot `/Users/islamaibekov/Downloads/Uxcel Web 43.png` and [Mobbin catalogue](https://mobbin.com/screens/b1eceabc-ceaf-4032-8951-3870d1072832). Extend the existing Mental shell. Code-led; explicit reference settles composition without a concept tournament.

## Direction contract

THESIS: A visual catalogue makes the five ORT directions easy to scan and opens actual bank topics.

OWN-WORLD: Local Google Sans, Mental blue actions, white canvas, 24px cards/12px inner panels, pale gray art stages. New editable vector objects match the supplied Uxcel reference’s dark rounded contours and saturated flat colors.

STORY: Choose a subject and sorting order, open a direction and read its server-returned topics. No invented authors, ratings, durations, achievements or playable lessons. Editorial directions are clearly distinguished from published lessons; unavailable data is not zero.

FIRST VIEWPORT: Courses title and short description; left category chips, right sorting control; thin divider; three equally aligned illustrated cards per desktop row, then two and one responsively. Large 4:3 artwork above title, subject, concise description and availability. Topic detail reuses the artwork in its right rail and is specified in the separate detail surface brief; it has no breadcrumbs or local back link.

FORM: Direct user-selected structure, seed not applicable. Shared shell retains its 257px sidebar and 30px workspace insets. The grid has three columns above 1200px, two at 1200px or below, one at 600px or below; gaps are 24px and 20px on mobile. Cards use 24px corners and 8px padding, art panels 12px corners and 4:3 ratio, artwork 78% width capped at 280px, buttons 12px corners. Title/intro/card title/description/footer/kind typography is 32/17/18/14/13/11px; mobile title/intro is 28/15px. Description min-height 4.8em aligns the footer. Categories intentionally use 10px corners and selected grays #efeff0/#d8d8dc; unpainted inner links and error notices use 16px. These are local documented values, not detector ignores or global retokenization. Detail layout and responsive behavior belong to the [course-detail brief](src-pages-platform-home-ui-course-detail-tsx.md). Hover/focus lifts artwork by 3px; reduced motion removes that movement.

INTERACTION: Five editorial ORT directions remain visible with «Темы готовятся» when the section API succeeds with no records. Additional server sections appear under Other using the original empty-book SVG. Categories filter locally; sorting offers default order, Russian title order and descending question count. The latest user request removes the Filters button and panel, published-only checkbox, and catalogue footnote. The empty-category action returns to all directions while preserving sort. Card navigation uses `/assignments?section=…`; detail topics and counts come from the API. Browser Back preserves local category and sort during the current visit; reload resets them. Unknown section URLs show not found after a successful section response. Loading, error, empty bank, empty category and empty topics remain distinct. An API error reports unknown availability and allows retry; it is not zero. Native links, buttons, aria-pressed and loading/alert semantics remain accessible. No author, rating, bookmark or playable lesson is implied.

FINISH: The independent fresh-context reviewer returned SHIP for the catalogue. After the user removed Filters controls and the footnote, the same reviewer returned Delta SHIP for the updated source and desktop/mobile captures: the requested elements are gone, remaining categories and sorting are aligned, and no residual logic or gaps remain. The delta verdict covers only that change. Local-value detector advisories are documented without ignore rules. No raster is shipped.

## Assets and evidence

Five original editable `course-*.svg` assets use 240×180 viewBoxes, 2.8px dark rounded contours and saturated flat artwork colors. They extend the original 14-file set to 19 SVGs without changing the home’s 8-of-14 inventory. The catalogue also reuses `empty-book.svg` for extra server sections and empty categories. Names, counts and actions remain HTML. [Editable course contact sheet](../../docs/assets/mental-course-illustrations.svg); [catalogue behavior](../../docs/courses.md); [asset guide](../../docs/illustrations.md); [source archive](../review/uxcel-courses/mental-course-illustrations.zip).

Current catalogue evidence after the requested removal: [desktop](../review/uxcel-courses/desktop.png), [tablet](../review/uxcel-courses/tablet.png), [mobile](../review/uxcel-courses/mobile.png), [narrow](../review/uxcel-courses/narrow.png), [empty bank](../review/uxcel-courses/empty.png), [API error](../review/uxcel-courses/error.png), [category selection](../review/uxcel-courses/category.png), [illustrations](../review/uxcel-courses/illustrations.png). The older detail captures in this directory are superseded by `.impeccable/review/uxcel-course-detail` and its separate review. Captures use intercepted HTTP data and do not establish that live courses or topics have been published. The three-flag legacy learning demonstration is unchanged.

[DESIGN.md](../../DESIGN.md) and the sidecar’s `accountCourses` and `courseIllustrations` extensions record the implemented visual parameters. Home constraints remain in their separate surface brief.
