# mental

<!-- impeccable:product-schema 1 -->

## Platform

Web for students preparing for ОРТ in Kyrgyzstan, including users on inexpensive Android phones. React, TypeScript, Vite, TanStack Router and Query, Zustand for the local exam journal, and Radix primitives.

## Product Purpose

Visitors can take public ОРТ practice exams. Signed-in students follow a preparation plan, take lessons and practice questions, save difficult material, and review training scores against a goal.

## Capabilities and Constraints

- The platform validates the cookie session through `GET /me`. The home page resumes an active exam first, then suggests the earliest unfinished plan task. Students with an empty or completed plan can choose a practice exam.
- The plan at `/homework`, courses at `/assignments`, lessons at `/lessons/:lessonId`, and practice at `/practice` use server content and progress. The course catalogue includes published bank topics. The topbar search links to those topics.
- `/ort` has the public exam flow. `/probniki` uses the student account and its exam history. The server owns questions, deadlines, answers and scoring. The browser journals pending exam answers in IndexedDB. The result is a training estimate. It links to preparation by plan, Premium or consultation according to the student's session and access.
- `/progress` uses real learning goals, streak, activity and mock-exam history. The score chart displays up to 20 completed scored attempts and the student's target, when available.
- `/premium` shows trial or paid subscription status, real tariffs and a promo quote. Online payment awaits a payment provider. A configured support link offers a way to arrange access. When subscription enforcement is enabled on the server, learning screens and saved material require current access. Students can still open exams, progress, settings and the subscription page.
- `/saved` lists bookmarked learning material. `/settings` lets students update their profiles, daily goal and sound preference, manage account security and view their reports about questions. Notification controls are disabled until delivery is available. `/login/reset` uses the server's recovery flow.
- User-facing states use server confirmations. Test fixtures and answer keys are confined to `tests/` and excluded from builds.

## Design

The shared shell follows the approved Uxcel-inspired layout, with Google Sans, Mental's Sky blue, white and selective Hot Pink attention accents. Mobile navigation uses a drawer. Miki uses the supplied brand artwork and one reusable animation component. [Design system](DESIGN.md) · [Student account](docs/platform-account.md).
