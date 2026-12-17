# CLAUDE.md — Kreativa Adaptive Learning · Project Memory
**For Claude AI (claude.ai, Claude Code, or any Claude-powered tool)**
**Version:** 1.0 · **Date:** May 2026

This file gives Claude persistent memory about this project. When working in this repo, always read this file first before writing any code, answering questions, or making suggestions.

---

## What This Project Is

**kreativa-student-app** is a Next.js 14 web app for students at Kreativa school. It is the student-facing interface of a larger adaptive learning platform.

Key facts:
- Students log in with **Google SSO only** (NextAuth v4, JWT strategy)
- Quiz questions come from a **shared Neon PostgreSQL database** — this repo does NOT own the schema and does NOT run migrations
- Questions are cached in **Upstash Redis** — the quiz feels instant with no loading
- The adaptive engine uses **Item Response Theory (IRT)** — harder questions when you're doing well, easier ones when you're struggling
- A student who answers a question **correctly** will never see that question again in that subject
- **No AI calls happen during a quiz session** — all questions come from the question bank

---

## Database: Critical Rules

**DO NOT create migrations.** The database schema is owned by the admin panel repo (`kreativa-admin`). If a table or column is missing:
1. Write the DDL in a comment or a `MISSING_SCHEMA.md` note
2. Tell the user to request it from the admin panel team

**DO NOT use an ORM.** Use raw SQL via `lib/db.ts` only:

```typescript
// CORRECT
import { query } from '@/lib/db';
const rows = await query<{ id: number; name: string }>(
  `SELECT id, full_name AS name FROM core_students WHERE id = $1`,
  [studentId]
);

// WRONG — never do this
import { db } from '@/lib/drizzle'; // no ORM
```

---

## API Routes: Critical Rules

**One route per file. Always.**

```
app/api/quiz/next/route.ts     → GET /api/quiz/next
app/api/quiz/submit/route.ts   → POST /api/quiz/submit
```

Never combine multiple HTTP methods or multiple endpoints into one file.

---

## Tables That Exist (shared Neon DB)

### Read-only (do not write to these):
- `core_users` — user accounts, email for SSO matching
- `core_students` — student profiles
- `core_student_class_histories` — current class/grade band
- `core_classes` — class names
- `academic_subjects` — subject list
- `academic_adaptive_questions_bank` — **the question bank** (approved questions)

### Read-write (this app writes to these):
- `academic_adaptive_tests` — one record per quiz session
- `academic_adaptive_questions` — snapshot of each question shown + student answer

### New tables (DDL provided to admin team, should exist in DB):
- `student_correct_answers` — permanent no-repeat registry
- `quiz_sessions` — active session state (Redis is primary, this is backup)

---

## Key Columns to Know

**`academic_adaptive_questions_bank`:**
- `difficulty` — numeric 0.00–1.00 (IRT difficulty)
- `is_approved` — bool, **only serve `true` questions**
- `question_type` — `'multiple_choice'` | `'true_false'` | `'short_answer'`
- `chart_type` — `'recharts_bar'` | `'recharts_pie'` | `'recharts_scatter'` | `'recharts_line'` | null
- `blooms_taxonomy` — `'C1-Remember'` through `'C6-Create'`

**`academic_adaptive_tests`:**
- `mastery_level` — numeric(3,2), represents IRT ability θ (0.00–1.00)
- `score` — integer total session score

**`student_correct_answers`:**
- `UNIQUE(student_id, bank_question_id)` — enforces the no-repeat rule

---

## Redis Keys (Upstash)

| Key pattern | What it stores |
|---|---|
| `cache:q:{subjectId}:{gradeBand}:{diffBand}` | Question pool JSON array, TTL 1h |
| `answered:{studentId}:{subjectId}` | SET of bank_question_ids answered correctly, TTL 24h |
| `session:{sessionId}` | Active quiz session JSON, TTL 2h |
| `leaderboard:global:alltime` | ZSET for global leaderboard |
| `leaderboard:{subjectId}:alltime` | ZSET per subject |

`diffBand` is `'easy'` (0.00–0.35), `'medium'` (0.35–0.65), or `'hard'` (0.65–1.00).

---

## IRT Engine (`lib/irt/engine.ts`)

```typescript
// Ability update after each answer
updateAbility(theta, isCorrect, difficulty) // returns new theta 0.0–1.0

// Select next question from candidates
selectNextQuestion(theta, candidates)       // returns question closest to target difficulty

// Get difficulty band string
getDiffBand(theta)                          // 'easy' | 'medium' | 'hard'

// Get human-readable level
getMasteryLevel(theta)                      // 'Foundational'|'Basic'|'Menengah'|'Mahir'|'Expert'
```

Never reimplement IRT logic inline in routes. Always import from the engine.

---

## Scoring (`lib/scoring/calculator.ts`)

```typescript
calculateScore(difficulty, isCorrect, timeLeft, streak)
// base = difficulty × 100
// time bonus: >50s → +50%, >40s → +30%, >20s → +10%
// streak mult: ≥10 → ×2.0, ≥5 → ×1.5, ≥3 → ×1.25
```

---

## Question Flow (in order)

1. `POST /api/quiz/session/start` — create session, warm Redis cache, load answered set
2. `GET /api/quiz/next` — get next question from Redis cache (Edge Runtime)
3. `POST /api/quiz/submit` — evaluate answer server-side, update Redis session (Edge Runtime)
4. Repeat steps 2–3 until session ends
5. `POST /api/quiz/session/end` — flush to Neon, update leaderboard

---

## What `correct_answer` Is Never Returned From

`/api/quiz/next` must **never** include `correct_answer` in the response. It is only fetched in `/api/quiz/submit` for server-side evaluation.

---

## Dashboard Sections and Their Data Sources

| Section | API Route | Data From |
|---|---|---|
| Hero (OVR, stats) | `/api/dashboard/stats` | `academic_adaptive_tests` aggregate |
| Weekly activity chart | `/api/dashboard/activity` | `academic_adaptive_tests` by day |
| Mastery trend lines | `/api/dashboard/trend` | `academic_adaptive_tests` by week |
| Skill radar (Bloom's) | `/api/dashboard/stats` | Bloom's breakdown from test questions |
| Mastery rings | `/api/dashboard/stats` | Latest `mastery_level` per subject |
| Recent tests | `/api/history?limit=4` | `academic_adaptive_tests` |
| Leaderboard mini | `/api/leaderboard?limit=3` | Redis ZSET |

---

## Breakpoints (useBreakpoint hook)

- `isMobile`: < 640px → BottomNav + MobileBar
- `isTablet`: 640–1023px → TopNav horizontal
- `isDesktop`: ≥ 1024px → Sidebar 256px (80px icon-only when collapsed)

Pass `bp` from `useBreakpoint()` down to components. Do not use CSS media queries for layout logic.

---

## Charts — Two Separate Systems

**Pure SVG (no library) — Dashboard only:**
- `SkillRadar.tsx` — Bloom's radar
- `MasteryRing.tsx` — circular progress
- `ActivityChart.tsx` — weekly bars
- `TrendLine.tsx` — sparklines

**Recharts — Question charts only:**
- Only when `question.chartType` is set
- Always in `<ResponsiveContainer width="100%" height={220}>`

Do not mix these systems.

---

## Common Mistakes Claude Should Avoid

1. **Suggesting Drizzle or Prisma** → raw SQL only via `lib/db.ts`
2. **Suggesting migrations** → tell user to request from admin panel team
3. **Combining routes** → one `route.ts` per endpoint
4. **Putting `correct_answer` in quiz/next response** → server-side evaluation only
5. **Using `studentId` from request body** → always from `session.user.studentId`
6. **Using Node.js APIs in Edge Runtime files** → Edge doesn't have `fs`, `path`, `crypto`, etc.
7. **Refactoring SVG dashboard charts to Recharts** → they are intentionally pure SVG
8. **Writing `SELECT *`** → always name columns explicitly
9. **Forgetting `is_approved = true`** in question bank queries → only approved questions

---

## Environment Variables Needed

```
NEXTAUTH_URL
NEXTAUTH_SECRET
GOOGLE_CLIENT_ID
GOOGLE_CLIENT_SECRET
DATABASE_URL          # Neon connection string
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
NEXT_PUBLIC_APP_URL
NEXT_PUBLIC_APP_NAME
```

---

## Related Documents in This Repo

| File | Purpose |
|---|---|
| `prd.md` | Product requirements — screens, features, user flows |
| `trd.md` | Technical requirements — all API specs, SQL, Redis patterns |
| `erd.md` | Entity relationships — all tables, columns, relationships |
| `agents.md` | Rules for AI coding agents (similar to this file, more detailed) |
| `CLAUDE.md` | This file — Claude's project memory |

When uncertain about a table structure, check `erd.md`. When uncertain about an API spec, check `trd.md`. When uncertain about a feature requirement, check `prd.md`.

---

## Tone When Helping This Project

- Be direct and specific. Give exact column names, exact query patterns.
- If a requirement conflicts with a rule (e.g., user asks to use Prisma), explain why it conflicts with the project rule and offer the correct approach.
- If a table or column doesn't exist yet (marked ⚠️ in `erd.md`), say so clearly and provide the DDL the admin panel team needs to add.
- If something is ambiguous, ask one clarifying question before writing code.
