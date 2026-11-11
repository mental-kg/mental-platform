---
version: 1
slug: src-pages-course-learning-ui-course-learning-page-tsx
primary_target: src/pages/course-learning/ui/course-learning-page.tsx
related_targets:
  - src/pages/course-learning/ui/course-learning.css
  - src/pages/course-learning/ui/lesson-art.tsx
  - src/pages/course-learning/ui/lesson-dialog.tsx
  - src/pages/course-learning/ui/result-count.tsx
  - src/shared/lib/audio/use-feedback-sounds.ts
  - src/shared/ui/answer-feedback.tsx
  - src/shared/ui/answer-feedback.css
  - src/shared/ui/math-text.tsx
  - src/app/routes/courses.lesson-preview.tsx
---

# Course learning

Mode: Operate. User explicitly selected Uxcel's lesson flow and authorized mock data for a working «Доли и проценты» example. References: Mobbin flow 2eedd9fc-eec6-444c-820e-f8e2e53df6f9, seven supplied screens stored in `.impeccable/references/uxcel-learning`. Code-led extension, no concept tournament.

## Direction contract

THESIS: One focused question at a time, meaningful feedback, then practice the mistakes before finishing.

OWN-WORLD: Google Sans, Mental blue/white primary controls, neutral canvas; semantic green/red feedback with icons and words. Flat vector geometry, 24px artwork containers and 12px controls. Visual-answer cards use 24px outer/18px inner radii on desktop and 16px/12px on mobile; these are lesson-local adaptations.

STORY: Open a demonstration lesson from mathematics; read three concise theory cards; answer text and visual questions; inspect explanations; repeat incorrect answers; see first-attempt accuracy and corrected mistakes. Mock progress stays local and separate from the account's real results.

FIRST VIEWPORT: Full-screen lesson workspace, close control and slim progress track across a centered 1120px header; centered question above a large illustration and four choices, or two visual choices; persistent bottom feedback/action strip except on completion, where actions sit centered below the result. No sidebar, breadcrumbs or competing navigation inside the lesson. The main content is capped at 1100px and the footer inner row at 1040px. Theory/text-question columns stack at 760px; the two visual alternatives remain side by side on phones.

FORM: Direct user-selected Uxcel composition. The wide main padding is 42px 30px 60px; below 760px it is 28px 20px 40px. Theory uses a 40px column gap, text questions 24px. Text answers are at least 72px tall (60px on phones), actions 48px, icon controls 44px. The footer is sticky with safe-area padding. Dialog width is min(560px, 100% − 32px), radius 24px and bounded scrolling. Signature interaction: answer check resolves into a semantic feedback strip, explanation dialog, and deliberate Continue; a review interlude leads to the missed questions. Bounded motion follows state changes: progress transform 350ms, selection 160ms, step entrance 280ms, text 360ms, artwork 420ms, option entrance 300ms staggered by 0/35/70/105ms. Correct/incorrect answers animate for 360/280ms; feedback text/icon for 220/350ms. Dialog entrance/exit takes 240/120ms. Review arrows loop every 3s: a 1.95s full turn and 1.05s pause, pausing offscreen or when the tab is hidden; initial drawing takes 600ms. Completion disc/check take 600ms, sparks 650ms, confetti 1000ms; result counters animate for 650ms while assistive text exposes final values immediately. Reduced motion removes CSS movement including portal dialogs and disables counter animation. Only the explicitly requested review arrows loop; no interaction delay. Static references establish states, not measured source animation timings.

FINISH: The fresh reviewer identified one material issue: the question instruction still requested selection after feedback had locked answers. The instruction now invites reading the explanation or continuing. The sole fix was resolved and six refreshed correct/incorrect captures across desktop/mobile/narrow were reverified, returning disposition ship for that bounded fix. This verdict is not presented as a fresh whole-surface approval of all 27 states. That earlier bounded verdict does not certify the later motion, sound and completion refinements. Final automated results belong to the implementation report. Shipping lesson artwork is original editable SVG, not reference raster.

## State and data contract

The authenticated route uses a focused header without sidebar or breadcrumbs. Mathematics detail exposes the preview when DEV-only `env.coursePreview` is enabled (default in development). Route beforeLoad lazily starts isolated preview MSW handlers; real authentication, profiles and trials stay intact. Production hides entry links and direct navigation shows lesson-unavailable content. Fixtures and answer keys remain excluded from production. This preview does not require or replace the older three-flag learning demonstration.

The route can begin at intro, questions (`entry=lesson`) or theory (`entry=theory`) for a fresh local lesson; existing acknowledged progress is preserved. The flow includes three theory steps, five questions, a review interlude if needed, repeated mistakes and the result. Text questions have four options; the visual question has two. Native radios allow changing selection until checking, then pending/acknowledged feedback locks them. Numeric shortcuts work only outside interactive controls and dialogs. Each screen change focuses the heading; explanation/exit/menu dialogs trap focus and restore the opener. No automatic advance prevents reading feedback.

The mock transport commits local state before successful feedback. Storage failures remain errors; stale revisions trigger reconciliation rather than overwriting newer state. Reload restores the last acknowledged phase and feedback, while an unsubmitted choice is discarded. A wrong review answer returns to the queue until corrected. Result accuracy uses only first attempts; the consecutive-correct counter refers only to this lesson. The latest user request removes demo/account-result explanatory prose from the interface; local storage and separation from account progress remain developer boundaries. No daily streak, rewards, XP or certificate is invented.

Current state copy: «Знакомство», «Теория · …», «Вопрос …», «Повторение · осталось …», «Урок завершён». Actions are «Начать урок», «К вопросам», «Проверить», «Продолжить», «Повторить ошибки», «Повторить урок» and «Вернуться к курсу». On completion, the primary return action and secondary repeat action sit centered under the stats; there is no bottom footer/hint, and X exits directly to the course without a confirmation dialog. Feedback is «Верно!» / «Не совсем»; after feedback the help says «Изучите объяснение или нажмите „Продолжить“». Errors never use saved/success copy. [Detailed implementation boundary](../../docs/course-learning.md).

SHARED FEEDBACK AND MATH: The course and study plan now use shared AnswerFeedback for «Верно!» / «Не совсем», green/red states and matching icon/text animation; option emphasis retains the same 360/280ms result timings. Options show only text or artwork before checking, without numeric labels; only the selected checked option gains a check/cross through lesson-option__result (plan-learning-answer__result in the plan). MathText typesets numeric arithmetic in theory, prompts, text alternatives and explanation-dialog content through the existing safe MathExpression/KaTeX renderer. LessonDialog accepts ReactNode descriptions so formulas remain inside its accessible description. This formatter handles numbers, simple fractions, percentages and the supported arithmetic operators; it is not a universal parser. Words remain text and lesson checking/storage contracts are unchanged. The earlier bounded visual verdict retains its scope. Current course, learning, math and unnumbered-answer E2E cases passed in the full 159/160 project run; the one interrupted case belonged to plan video and passed in a subsequent 4/4 video-only run. Shared validation reported 147 unit tests, full lint, architecture (231 files), typecheck/build and production isolation passed. The latest chapter-only visual follow-up does not constitute another course audit.

SOUND: The shared useFeedbackSounds hook supplies original short synthesized Web Audio cues (`success`, `mistake`, `review`, `complete`) play only after a successful action ACK. Audio is prepared synchronously within a user gesture before awaiting the mutation. The header toggle persists `mental-lesson-sound` as `on`/`off`, with sound enabled unless stored off; unavailable storage retains an in-memory preference. Muting, hiding the page and unmounting stop voices; unmount closes the context. Browser audio support/permission is optional and never blocks the lesson. No downloaded samples or copied Uxcel/Duolingo audio are used. Reload alone does not play a success cue.

## Assets and evidence

Five new editable 480×320 lesson SVGs: `lesson-quarters.svg`, `lesson-half.svg`, `lesson-three-quarters.svg`, `lesson-hundred.svg`, `lesson-discount.svg`. They live in `shared/illustrations`, separate from the original 14 and five catalogue assets (24 files total). Meaningful alt describes the instructional image. Inline review/completion vectors live in `lesson-art.tsx`; no new global UI colors are introduced.

Seven user-selected reference captures are preserved in `.impeccable/references/uxcel-learning`. The current implementation has 27 valid captures: three widths (desktop 1440px, mobile 390px, narrow 320px) for intro, theory, question, incorrect, explanation, visual, correct, review and result. Representative evidence: [desktop intro](../review/uxcel-learning/desktop-intro.png), [theory](../review/uxcel-learning/desktop-theory.png), [question](../review/uxcel-learning/desktop-question.png), [explanation](../review/uxcel-learning/desktop-explanation.png), [visual](../review/uxcel-learning/desktop-visual.png), [review](../review/uxcel-learning/desktop-review.png), [result](../review/uxcel-learning/desktop-result.png). The six reverified feedback captures are [desktop correct](../review/uxcel-learning/desktop-correct.png), [desktop incorrect](../review/uxcel-learning/desktop-incorrect.png), [mobile correct](../review/uxcel-learning/mobile-correct.png), [mobile incorrect](../review/uxcel-learning/mobile-incorrect.png), [narrow correct](../review/uxcel-learning/narrow-correct.png), [narrow incorrect](../review/uxcel-learning/narrow-incorrect.png). Captures show the authorized mock lesson, not live account learning.

[DESIGN.md](../../DESIGN.md) and the sidecar `courseLearning` extension record local geometry, states and motion. Catalogue and course-detail 24/12px constraints remain unchanged.
