# TRD — Kreativa Adaptive Learning · Technical Requirements Document
**Version:** 1.0 · **Date:** May 2026 · **Status:** Engineering Reference

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Tech Stack](#2-tech-stack)
3. [Project Structure](#3-project-structure)
4. [Fundamental Engineering Rules](#4-fundamental-engineering-rules)
5. [Database Rules](#5-database-rules)
6. [API Design Rules](#6-api-design-rules)
7. [Caching Strategy — Upstash Redis](#7-caching-strategy--upstash-redis)
8. [Authentication Implementation](#8-authentication-implementation)
9. [IRT Engine Implementation](#9-irt-engine-implementation)
10. [Scoring Engine Implementation](#10-scoring-engine-implementation)
11. [Quiz Session Lifecycle](#11-quiz-session-lifecycle)
12. [No-Repeat Enforcement](#12-no-repeat-enforcement)
13. [All API Routes — Spec per File](#13-all-api-routes--spec-per-file)
14. [Environment Variables](#14-environment-variables)
15. [Performance Patterns](#15-performance-patterns)
16. [Error Handling Standard](#16-error-handling-standard)
17. [Type Definitions](#17-type-definitions)

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│         KREATIVA STUDENT APP — Next.js 14               │
│              Deployed on Vercel                         │
│                                                         │
│  App Router Pages          API Routes                   │
│  /login                    /api/auth/[...nextauth]      │
│  /dashboard                /api/quiz/session/start      │
│  /practice                 /api/quiz/next        ← Edge │
│  /practice/[subject]       /api/quiz/submit      ← Edge │
│  /leaderboard              /api/quiz/session/end        │
│  /history                  /api/leaderboard             │
│  /history/[testId]         /api/history                 │
│  /profile                  /api/history/[testId]        │
│                            /api/dashboard/stats         │
│                            /api/dashboard/activity      │
│                            /api/dashboard/trend         │
│                            /api/profile                 │
└──────────────┬──────────────────────────────────────────┘
               │
     ┌─────────┴────────┬─────────────────────┐
     │                  │                     │
┌────▼─────┐   ┌────────▼──────┐   ┌─────────▼──────┐
│ UPSTASH  │   │     NEON      │   │    GOOGLE      │
│  REDIS   │   │  POSTGRESQL   │   │   OAUTH 2.0    │
│          │   │               │   │                │
│ Question │   │ (shared with  │   │ Auth only      │
│ pool     │   │  admin panel  │   │                │
│ Answered │   │  repo — no    │   │                │
│ sets     │   │  migrations)  │   │                │
│ Sessions │   │               │   │                │
│ Boards   │   │               │   │                │
└──────────┘   └───────────────┘   └────────────────┘
```

---

## 2. Tech Stack

| Layer | Technology | Version | Notes |
|---|---|---|---|
| Framework | Next.js | 14.x | App Router, Edge Runtime supported |
| Language | TypeScript | 5.x | Strict mode enabled |
| Auth | NextAuth.js | 4.x | Google Provider, JWT strategy |
| Styling | Tailwind CSS | 3.x | Utility-first |
| Components | shadcn/ui | latest | Accessible headless UI |
| Animation | Framer Motion | 11.x | For quiz feedback transitions |
| Celebration | canvas-confetti | 1.x | Streak/session celebration |
| Sound | Howler.js | 2.x | Quiz sound effects |
| Math | react-katex + KaTeX | latest | LaTeX rendering in questions |
| Charts | Recharts | 2.x | Question charts (bar/pie/scatter/line) |
| Math Plot | Desmos API | — | Function graph embedding |
| Database | Neon PostgreSQL | — | Serverless Postgres, shared DB |
| DB Driver | `@neondatabase/serverless` | latest | **No ORM — raw SQL only** |
| Cache | Upstash Redis | — | REST client `@upstash/redis` |
| Data Fetch | SWR | 2.x | Client-side data fetching |
| Deployment | Vercel | — | Edge Functions for quiz hotpath |
| Error Track | Sentry | — | Phase 3 |
| Icons | Lucide React | latest | |
| Font | Source Sans 3 | — | Google Fonts |

---

## 3. Project Structure

```
kreativa-student-app/
│
├── app/
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx
│   │
│   ├── (student)/                    ← protected by middleware
│   │   ├── layout.tsx                ← responsive shell (sidebar/topnav/bottomnav)
│   │   ├── dashboard/
│   │   │   └── page.tsx
│   │   ├── practice/
│   │   │   ├── page.tsx              ← subject list
│   │   │   └── [subjectId]/
│   │   │       └── page.tsx          ← quiz session
│   │   ├── leaderboard/
│   │   │   └── page.tsx
│   │   ├── history/
│   │   │   ├── page.tsx
│   │   │   └── [testId]/
│   │   │       └── page.tsx
│   │   └── profile/
│   │       └── page.tsx
│   │
│   └── api/
│       ├── auth/
│       │   └── [...nextauth]/
│       │       └── route.ts
│       ├── quiz/
│       │   ├── session/
│       │   │   ├── start/
│       │   │   │   └── route.ts      ← POST
│       │   │   └── end/
│       │   │       └── route.ts      ← POST
│       │   ├── next/
│       │   │   └── route.ts          ← GET  (Edge)
│       │   └── submit/
│       │       └── route.ts          ← POST (Edge)
│       ├── leaderboard/
│       │   └── route.ts              ← GET
│       ├── history/
│       │   ├── route.ts              ← GET (list)
│       │   └── [testId]/
│       │       └── route.ts          ← GET (detail)
│       ├── dashboard/
│       │   ├── stats/
│       │   │   └── route.ts          ← GET
│       │   ├── activity/
│       │   │   └── route.ts          ← GET
│       │   └── trend/
│       │       └── route.ts          ← GET
│       └── profile/
│           └── route.ts              ← GET
│
├── lib/
│   ├── db.ts                         ← Neon client (raw SQL helper)
│   ├── redis.ts                      ← Upstash client
│   ├── auth.ts                       ← NextAuth config
│   ├── irt/
│   │   └── engine.ts                 ← IRT functions
│   ├── scoring/
│   │   └── calculator.ts             ← Score + time bonus + streak
│   └── cache/
│       ├── questions.ts              ← warm/get question pool
│       └── answered.ts               ← load/update answered set
│
├── hooks/
│   ├── useBreakpoint.ts
│   ├── useQuizSession.ts
│   ├── useSound.ts
│   └── useLeaderboard.ts
│
├── components/
│   ├── layout/
│   │   ├── Sidebar.tsx
│   │   ├── TopNav.tsx
│   │   ├── MobileBar.tsx
│   │   └── BottomNav.tsx
│   ├── dashboard/
│   │   ├── HeroBand.tsx
│   │   ├── SkillRadar.tsx            ← pure SVG, no lib
│   │   ├── MasteryRing.tsx           ← pure SVG
│   │   ├── ActivityChart.tsx         ← pure SVG bar
│   │   ├── TrendLine.tsx             ← pure SVG sparkline
│   │   └── LeaderboardMini.tsx
│   ├── quiz/
│   │   ├── QuestionCard.tsx
│   │   ├── QuestionChart.tsx         ← Recharts wrapper
│   │   ├── AnswerOptions.tsx
│   │   ├── TimerBar.tsx
│   │   └── FeedbackBanner.tsx
│   └── ui/                           ← shadcn/ui components
│
├── types/
│   ├── next-auth.d.ts
│   ├── quiz.ts
│   ├── student.ts
│   └── api.ts
│
├── middleware.ts                      ← route protection
└── public/
    └── sounds/
        ├── correct.mp3
        ├── wrong.mp3
        ├── streak-3.mp3
        ├── streak-5.mp3
        ├── streak-10.mp3
        ├── complete.mp3
        └── level-up.mp3
```

---

## 4. Fundamental Engineering Rules

These rules are **non-negotiable** for this project. Every engineer must follow them:

### Rule 1: No ORM — Raw SQL Only

```typescript
// ✅ CORRECT
const { rows } = await db.query(
  `SELECT id, full_name FROM core_students WHERE user_id = $1`,
  [userId]
);

// ❌ FORBIDDEN
import { eq } from 'drizzle-orm';
const student = await db.select().from(students).where(eq(students.userId, userId));
```

Use `@neondatabase/serverless` directly. Never install Drizzle, Prisma, Sequelize, or any ORM.

### Rule 2: No Migrations From This Repo

The Neon database is shared with the admin panel repo which owns all migrations. This repo **must never** run `CREATE TABLE`, `ALTER TABLE`, or `DROP TABLE`. Tables that need new columns (e.g., `started_at` on `academic_adaptive_tests`) must be requested from the admin panel team.

New tables required by this app (`student_correct_answers`, `quiz_sessions`) must also be created by the admin panel repo's migration system — provide the SQL DDL to that team.

### Rule 3: One Route Per File

Every API endpoint lives in its own `route.ts` file. Never combine endpoints.

```
// ✅ CORRECT
app/api/quiz/next/route.ts          → GET /api/quiz/next
app/api/quiz/submit/route.ts        → POST /api/quiz/submit

// ❌ FORBIDDEN
app/api/quiz/route.ts               → GET + POST combined
```

### Rule 4: Edge Runtime for Quiz Hotpath

The two most latency-sensitive routes must use Edge Runtime:

```typescript
// app/api/quiz/next/route.ts
export const runtime = 'edge';

// app/api/quiz/submit/route.ts
export const runtime = 'edge';
```

All other routes use the default Node.js runtime.

### Rule 5: No Direct DB Calls in Pages/Components

All database access goes through API routes. Server Components may call API routes via `fetch` or use inline `async` functions — but only through the `lib/db.ts` helper, never by importing `lib/db.ts` directly into client components.

### Rule 6: Session Validation on Every API Route

Every API route (except auth routes) must validate the session:

```typescript
const session = await getServerSession(authOptions);
if (!session?.user?.studentId) {
  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
}
```

---

## 5. Database Rules

### Connection Helper (`lib/db.ts`)

```typescript
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);

export async function query<T = Record<string, unknown>>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const result = await sql(text, params);
  return result as T[];
}
```

### SQL Style Guide

- Always use numbered parameters: `$1`, `$2`, etc.
- Always specify column names explicitly — never `SELECT *`
- Always add `LIMIT` on any query that could return many rows
- For inserts that must be idempotent: use `ON CONFLICT DO NOTHING`
- Timestamps: always use `NOW()` server-side, never client timestamps
- Never build query strings with string concatenation (SQL injection risk)

### Tables Used by This App

**Read-only tables (owned by admin panel repo):**

| Table | Used For |
|---|---|
| `core_students` | Student profile data |
| `core_users` | Email lookup for Google SSO |
| `core_student_class_histories` | Grade band + class lookup |
| `core_classes` | Class name |
| `academic_subjects` | Subject list |
| `academic_adaptive_questions_bank` | Question pool |

**Read-write tables (owned by admin panel repo, written by this app):**

| Table | Used For |
|---|---|
| `academic_adaptive_tests` | Create/update test session records |
| `academic_adaptive_questions` | Snapshot of questions shown to student + answers |

**New tables (DDL provided to admin panel team for migration):**

| Table | Used For |
|---|---|
| `student_correct_answers` | Permanent no-repeat tracking |
| `quiz_sessions` | Active session state backup |

### DDL for New Tables (provide to admin panel team)

```sql
-- No-repeat tracking
CREATE TABLE IF NOT EXISTS student_correct_answers (
  id               bigserial        PRIMARY KEY,
  student_id       int4             NOT NULL,
  bank_question_id bigint           NOT NULL,
  subject_id       bigint           NOT NULL,
  grade_band       varchar(20)      NOT NULL,
  answered_at      timestamp        DEFAULT NOW(),
  CONSTRAINT uq_student_question UNIQUE (student_id, bank_question_id)
);
CREATE INDEX idx_sca_student_subject ON student_correct_answers(student_id, subject_id);

-- Active session state (Redis is primary, this is backup)
CREATE TABLE IF NOT EXISTS quiz_sessions (
  id               uuid             PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       int4             NOT NULL,
  subject_id       bigint           NOT NULL,
  grade_band       varchar(20)      NOT NULL,
  started_at       timestamp        DEFAULT NOW(),
  ended_at         timestamp,
  current_ability  numeric(5,4)     DEFAULT 0.5000,
  questions_done   int4             DEFAULT 0,
  correct_count    int4             DEFAULT 0,
  total_score      int4             DEFAULT 0,
  streak_current   int4             DEFAULT 0,
  streak_max       int4             DEFAULT 0,
  question_ids_shown bigint[]       DEFAULT '{}',
  status           varchar(20)      DEFAULT 'active'
);

-- Additional columns on existing tables (request from admin panel team):
-- ALTER TABLE academic_adaptive_tests ADD COLUMN IF NOT EXISTS started_at timestamp;
-- ALTER TABLE academic_adaptive_tests ADD COLUMN IF NOT EXISTS ended_at timestamp;
-- ALTER TABLE academic_adaptive_tests ADD COLUMN IF NOT EXISTS duration_seconds int4;
-- ALTER TABLE academic_adaptive_tests ADD COLUMN IF NOT EXISTS speed_bonus int4 DEFAULT 0;
-- ALTER TABLE academic_adaptive_tests ADD COLUMN IF NOT EXISTS total_questions int4 DEFAULT 0;
-- ALTER TABLE academic_adaptive_tests ADD COLUMN IF NOT EXISTS correct_count int4 DEFAULT 0;
-- ALTER TABLE academic_adaptive_tests ADD COLUMN IF NOT EXISTS streak_max int4 DEFAULT 0;
-- ALTER TABLE academic_adaptive_questions ADD COLUMN IF NOT EXISTS time_spent_ms int4;
-- ALTER TABLE academic_adaptive_questions ADD COLUMN IF NOT EXISTS is_correct bool;
-- ALTER TABLE academic_adaptive_questions ADD COLUMN IF NOT EXISTS score_gained int4 DEFAULT 0;
-- ALTER TABLE academic_adaptive_questions ADD COLUMN IF NOT EXISTS answered_at timestamp;
```

---

## 6. API Design Rules

### Request/Response Format

All responses return JSON. HTTP status codes are meaningful:

| Status | Meaning |
|---|---|
| 200 | Success |
| 201 | Created |
| 400 | Bad request (validation error) |
| 401 | Unauthenticated |
| 403 | Forbidden (authenticated but not allowed) |
| 404 | Not found |
| 429 | Rate limited |
| 500 | Server error |

### Standard Error Shape

```json
{
  "error": "Human readable message",
  "code": "MACHINE_READABLE_CODE"
}
```

### Standard Success Shape

```json
{
  "data": { ... },
  "meta": { "page": 1, "total": 50 }  // only for paginated responses
}
```

### Input Validation

All POST body parameters must be validated before any DB/Redis call. Use `zod` for validation schemas.

---

## 7. Caching Strategy — Upstash Redis

### Redis Client (`lib/redis.ts`)

```typescript
import { Redis } from '@upstash/redis';

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL!,
  token: process.env.UPSTASH_REDIS_REST_TOKEN!,
});
```

### Key Schema

```
# Question pool cache — JSON array of QuestionObject
# TTL: 3600s (1 hour)
cache:q:{subjectId}:{gradeBand}:{diffBand}
  diffBand: "easy"   = difficulty 0.00–0.35
            "medium" = difficulty 0.35–0.65
            "hard"   = difficulty 0.65–1.00

# Answered-correct set per student per subject
# Members: stringified bank_question_id
# TTL: 86400s (24h, refreshed on session start)
answered:{studentId}:{subjectId}

# Active quiz session state — JSON
# TTL: 7200s (2h, abandoned session cleanup)
session:{sessionId}

# Leaderboard sorted sets — no TTL (persistent)
# member: "{studentId}:{studentName}"  score: total_score
leaderboard:global:alltime
leaderboard:{subjectId}:alltime
leaderboard:{subjectId}:weekly:{YYYY-WW}    TTL: 7 days
leaderboard:{subjectId}:monthly:{YYYY-MM}   TTL: 35 days
```

### Session State Shape (Redis)

```json
{
  "sessionId": "uuid",
  "studentId": 42,
  "subjectId": 1,
  "gradeBand": "Grade 10-12",
  "currentAbility": 0.4600,
  "questionsDone": 3,
  "correctCount": 2,
  "totalScore": 186,
  "streakCurrent": 2,
  "streakMax": 3,
  "questionIdsShown": [101, 245, 389],
  "pendingCorrect": [101, 245],
  "startedAt": "2026-05-19T10:00:00Z"
}
```

---

## 8. Authentication Implementation

### NextAuth Config (`lib/auth.ts`)

```typescript
import NextAuth from 'next-auth';
import GoogleProvider from 'next-auth/providers/google';
import { query } from './db';

export const authOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  session: { strategy: 'jwt', maxAge: 30 * 24 * 60 * 60 },
  callbacks: {
    async signIn({ user }) {
      const rows = await query(
        `SELECT s.id FROM core_students s
         JOIN core_users u ON s.user_id = u.id
         WHERE u.email = $1 AND s.enrollment_status = 'active'
         LIMIT 1`,
        [user.email]
      );
      return rows.length > 0;
    },
    async jwt({ token, user }) {
      if (user) {
        const rows = await query(
          `SELECT s.id, s.full_name, s.school_id,
                  s.program, s.curriculum
           FROM core_students s
           JOIN core_users u ON s.user_id = u.id
           WHERE u.email = $1 AND s.enrollment_status = 'active'
           LIMIT 1`,
          [user.email]
        );
        if (rows[0]) {
          token.studentId  = rows[0].id;
          token.schoolId   = rows[0].school_id;
          token.fullName   = rows[0].full_name;
          token.photoUrl   = user.image;
        }
      }
      return token;
    },
    async session({ session, token }) {
      session.user.studentId = token.studentId;
      session.user.schoolId  = token.schoolId;
      session.user.fullName  = token.fullName;
      session.user.photoUrl  = token.photoUrl;
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error:  '/login',
  },
};
```

### Middleware (`middleware.ts`)

```typescript
import { withAuth } from 'next-auth/middleware';

export default withAuth({ pages: { signIn: '/login' } });

export const config = {
  matcher: ['/((?!login|api/auth|_next|favicon|public|sounds).*)'],
};
```

---

## 9. IRT Engine Implementation

### `lib/irt/engine.ts`

```typescript
export const LEARNING_RATE = 0.12;

export function updateAbility(
  theta: number,
  isCorrect: boolean,
  difficulty: number
): number {
  if (isCorrect) {
    const gain = LEARNING_RATE * (1 - theta) * (0.3 + difficulty * 0.7);
    return parseFloat(Math.min(1.0, theta + gain).toFixed(4));
  } else {
    const loss = LEARNING_RATE * theta * (0.3 + (1 - difficulty) * 0.7);
    return parseFloat(Math.max(0.0, theta - loss).toFixed(4));
  }
}

export function getDiffBand(theta: number): 'easy' | 'medium' | 'hard' {
  if (theta < 0.35) return 'easy';
  if (theta < 0.65) return 'medium';
  return 'hard';
}

export function selectNextQuestion(
  theta: number,
  candidates: { id: number; difficulty: number }[]
): { id: number; difficulty: number } | null {
  if (candidates.length === 0) return null;
  const target = Math.min(1.0, theta + 0.05);
  const noise  = (Math.random() - 0.5) * 0.08;
  const final  = Math.max(0, Math.min(1, target + noise));
  return candidates.reduce((best, q) =>
    Math.abs(q.difficulty - final) < Math.abs(best.difficulty - final) ? q : best
  );
}

export function getMasteryLevel(theta: number): string {
  if (theta >= 0.80) return 'Expert';
  if (theta >= 0.60) return 'Mahir';
  if (theta >= 0.40) return 'Menengah';
  if (theta >= 0.20) return 'Basic';
  return 'Foundational';
}
```

---

## 10. Scoring Engine Implementation

### `lib/scoring/calculator.ts`

```typescript
export function calculateScore(
  difficulty: number,
  isCorrect: boolean,
  timeLeft: number,
  streak: number
): number {
  if (!isCorrect) return 0;

  const base  = Math.round(difficulty * 100);
  const tb    = timeLeft > 50 ? 0.5
              : timeLeft > 40 ? 0.3
              : timeLeft > 20 ? 0.1
              : 0;
  const sm    = streak >= 10 ? 2.0
              : streak >= 5  ? 1.5
              : streak >= 3  ? 1.25
              : 1.0;

  return Math.round(base * (1 + tb) * sm);
}
```

---

## 11. Quiz Session Lifecycle

```
1. POST /api/quiz/session/start
   ├─ Validate session (studentId)
   ├─ Fetch student grade_band from core_student_class_histories
   ├─ Fetch latest mastery_level from academic_adaptive_tests for subject
   ├─ CREATE quiz_sessions record in Neon
   ├─ Warm question pool in Redis (if cold):
   │   SET cache:q:{subjectId}:{gradeBand}:easy   (difficulty 0.00–0.35)
   │   SET cache:q:{subjectId}:{gradeBand}:medium  (difficulty 0.35–0.65)
   │   SET cache:q:{subjectId}:{gradeBand}:hard    (difficulty 0.65–1.00)
   ├─ Load answered-correct IDs into Redis SET:
   │   answered:{studentId}:{subjectId}
   └─ Return: { sessionId, currentAbility, masteryLevel, questionsAvailable }

2. GET /api/quiz/next?sessionId={id}    [Edge Runtime]
   ├─ GET session:{sessionId} from Redis
   ├─ Determine diffBand from currentAbility
   ├─ SRANDMEMBER cache:q:{s}:{g}:{band} COUNT 20  (random sample)
   ├─ Filter: remove IDs in answered:{studentId}:{subjectId} (SISMEMBER)
   ├─ Filter: remove IDs in session.questionIdsShown
   ├─ selectNextQuestion(ability, candidates)
   ├─ If candidate pool < 3: fallback to DB query (expand difficulty range)
   ├─ Update session.questionIdsShown in Redis
   └─ Return: { question: QuestionObject, sessionStats }

3. POST /api/quiz/submit               [Edge Runtime]
   ├─ GET session from Redis
   ├─ Evaluate isCorrect (server-side — never trust client)
   ├─ calculateScore(difficulty, isCorrect, timeSpentMs, streak)
   ├─ updateAbility(theta, isCorrect, difficulty)
   ├─ Update Redis session: ability, score, streak, correctCount
   ├─ If correct:
   │   SADD answered:{studentId}:{subjectId} {bankQuestionId}
   │   Append to session.pendingCorrect
   ├─ Return: { isCorrect, correctAnswer, explanation, hints, scoreGained,
   │            newAbility, masteryLevel, streakCount, timeBonusApplied }

4. POST /api/quiz/session/end
   ├─ GET session from Redis
   ├─ INSERT academic_adaptive_tests (final record)
   ├─ Batch INSERT academic_adaptive_questions (all answered questions)
   ├─ Batch INSERT student_correct_answers from pendingCorrect
   │   ON CONFLICT DO NOTHING
   ├─ Update leaderboard Redis ZSETs
   ├─ DELETE session:{sessionId} from Redis
   └─ Return: { finalScore, masteryBefore, masteryAfter, correctCount, totalQ, maxStreak }
```

---

## 12. No-Repeat Enforcement

### Two-Layer Defense

**Layer 1 — Redis (fast, in-memory):**
```
On session start: load all student_correct_answers.bank_question_id
                  into Redis SET answered:{studentId}:{subjectId}
                  TTL: 86400s

On quiz/next:     for each candidate question ID, SISMEMBER check
                  → exclude hits

On quiz/submit (correct): SADD answered:{studentId}:{subjectId} {id}
```

**Layer 2 — Neon DB (persistent, authoritative):**
```
On session/end:   batch INSERT student_correct_answers
                  ON CONFLICT (student_id, bank_question_id) DO NOTHING
```

**Recovery:** If Redis is cold (cache miss on `answered:*`), fall back to DB query to reload the SET. This prevents a wrong answer due to Redis eviction.

---

## 13. All API Routes — Spec per File

### `app/api/auth/[...nextauth]/route.ts`
Handler for all NextAuth.js auth flows (signin, signout, callback, session).
No custom logic beyond what's in `lib/auth.ts`.

---

### `app/api/quiz/session/start/route.ts`
**Method:** POST
**Auth:** Required
**Body:**
```json
{ "subjectId": 1 }
```
**Actions:**
1. Validate subjectId is a positive integer
2. Query `core_student_class_histories` for grade_band
3. Query `academic_adaptive_tests` for latest `mastery_level` per subject
4. Insert into `quiz_sessions`
5. Call `warmQuestionPool(subjectId, gradeBand)`
6. Call `loadAnsweredSet(studentId, subjectId)`
7. Return session data

**Response 201:**
```json
{
  "sessionId": "uuid",
  "currentAbility": 0.41,
  "masteryLevel": "Menengah",
  "questionsAvailable": 87
}
```

---

### `app/api/quiz/next/route.ts`
**Method:** GET
**Runtime:** Edge
**Auth:** Required
**Query:** `?sessionId=uuid`
**Actions:**
1. Load session from Redis
2. Determine diffBand
3. Get question sample from Redis cache
4. Filter answered + already-shown
5. selectNextQuestion via IRT
6. Update session.questionIdsShown in Redis
7. Return question (never include correct_answer in response)

**Response 200:**
```json
{
  "question": {
    "id": 245,
    "questionText": "...",
    "questionType": "multiple_choice",
    "optionsJson": ["A","B","C","D"],
    "difficulty": 0.7,
    "tag": "Math Plots",
    "bloomsTaxonomy": "C4-Analyze",
    "chartType": null,
    "chartData": null,
    "illustrationUrl": null,
    "hintsJson": ["hint 1", "hint 2"],
    "subTopic": "Quadratic Functions"
  },
  "sessionStats": {
    "questionNumber": 4,
    "totalQuestions": 10,
    "currentAbility": 0.47,
    "masteryLevel": "Menengah",
    "streakCurrent": 2,
    "totalScore": 186
  }
}
```

**IMPORTANT:** `correct_answer` and `explanation` are NEVER included in this response.

---

### `app/api/quiz/submit/route.ts`
**Method:** POST
**Runtime:** Edge
**Auth:** Required
**Body:**
```json
{
  "sessionId": "uuid",
  "bankQuestionId": 245,
  "studentAnswer": "a < 0, b > 0, c > 0",
  "timeSpentMs": 7400
}
```
**Evaluation (server-side only):**
- Fetch `correct_answer` from `academic_adaptive_questions_bank` WHERE `id = bankQuestionId`
- Compare with `studentAnswer` (trim, lowercase, float tolerance for numbers)

**Response 200:**
```json
{
  "isCorrect": true,
  "correctAnswer": "a < 0, b > 0, c > 0",
  "explanation": "Parabola opens downward → a < 0...",
  "hints": ["hint 1"],
  "scoreGained": 91,
  "baseScore": 70,
  "timeBonusApplied": 0.3,
  "streakMultiplier": 1.25,
  "newAbility": 0.4700,
  "masteryLevel": "Menengah",
  "streakCount": 3
}
```

---

### `app/api/quiz/session/end/route.ts`
**Method:** POST
**Auth:** Required
**Body:**
```json
{ "sessionId": "uuid" }
```
**Actions:**
1. Get session from Redis
2. INSERT `academic_adaptive_tests`
3. Batch INSERT `academic_adaptive_questions` for all answered
4. Batch INSERT `student_correct_answers` for pendingCorrect
5. Update leaderboard ZSETs (global + subject)
6. DELETE Redis session key

**Response 200:**
```json
{
  "testId": 1042,
  "finalScore": 340,
  "masteryBefore": 0.41,
  "masteryAfter": 0.47,
  "correctCount": 7,
  "totalQuestions": 10,
  "maxStreak": 3,
  "durationSeconds": 312
}
```

---

### `app/api/leaderboard/route.ts`
**Method:** GET
**Auth:** Required
**Query:** `?subjectId=0&period=alltime&limit=20`
- `subjectId=0` means global (all subjects)

**Actions:**
1. Build Redis key from subjectId + period
2. `ZRANGE key 0 (limit-1) REV WITHSCORES`
3. Parse member string `"{studentId}:{name}"` to extract fields
4. Find student's own rank: `ZRANK key member` + `ZSCORE`

**Response 200:**
```json
{
  "rankings": [
    { "rank": 1, "studentId": 7, "name": "Ziyan", "score": 570, "level": "Expert" }
  ],
  "myPosition": { "rank": 12, "score": 75 }
}
```

---

### `app/api/history/route.ts`
**Method:** GET
**Auth:** Required
**Query:** `?page=1&limit=20`

**SQL:**
```sql
SELECT
  t.id, s.name AS subject_name, s.id AS subject_id,
  t.test_date, t.score, t.mastery_level,
  t.total_questions, t.correct_count
FROM academic_adaptive_tests t
JOIN academic_subjects s ON t.subject_id = s.id
WHERE t.student_id = $1
ORDER BY t.test_date DESC
LIMIT $2 OFFSET $3
```

**Response 200:**
```json
{
  "data": [ { "id": 1042, "subjectName": "Math", "testDate": "...", "score": 156, "masteryLevel": 0.46, "correctCount": 7, "totalQuestions": 10 } ],
  "meta": { "page": 1, "limit": 20, "total": 17 }
}
```

---

### `app/api/history/[testId]/route.ts`
**Method:** GET
**Auth:** Required
**Params:** `testId` (integer)

**SQL:**
```sql
SELECT
  q.id, q.question_text, q.options_json, q.correct_answer,
  q.student_answer, q.is_correct, q.time_spent_ms,
  q.score_gained, q.explanation, q.question_type,
  q.chart_type, q.chart_data, q.hints_json,
  q.illustration_url, q.blooms_taxonomy,
  b.difficulty, b.sub_topic
FROM academic_adaptive_questions q
LEFT JOIN academic_adaptive_questions_bank b ON q.bank_question_id = b.id
WHERE q.adaptive_test_id = $1
  AND (SELECT student_id FROM academic_adaptive_tests WHERE id = $1) = $2
ORDER BY q.id ASC
```

(The subquery guards that the student can only see their own test.)

---

### `app/api/dashboard/stats/route.ts`
**Method:** GET
**Auth:** Required

**SQL (3 queries, run in parallel with Promise.all):**
```sql
-- Query 1: aggregate stats
SELECT
  COUNT(*) AS total_tests,
  COALESCE(AVG(score), 0) AS avg_score,
  COALESCE(SUM(total_questions), 0) AS total_questions_answered
FROM academic_adaptive_tests
WHERE student_id = $1

-- Query 2: latest mastery per subject
SELECT
  t.subject_id,
  s.name AS subject_name,
  t.mastery_level
FROM academic_adaptive_tests t
JOIN academic_subjects s ON t.subject_id = s.id
WHERE t.student_id = $1
  AND t.id IN (
    SELECT MAX(id) FROM academic_adaptive_tests
    WHERE student_id = $1
    GROUP BY subject_id
  )

-- Query 3: best streak (from quiz_sessions if available, else 0)
SELECT COALESCE(MAX(streak_max), 0) AS best_streak
FROM quiz_sessions
WHERE student_id = $1
```

---

### `app/api/dashboard/activity/route.ts`
**Method:** GET
**Auth:** Required
**Query:** `?days=7`

**SQL:**
```sql
SELECT
  DATE(test_date) AS day,
  SUM(score) AS total_score,
  COUNT(*) AS session_count,
  COALESCE(SUM(total_questions), 0) AS total_questions
FROM academic_adaptive_tests
WHERE student_id = $1
  AND test_date >= NOW() - INTERVAL '7 days'
GROUP BY DATE(test_date)
ORDER BY day ASC
```

---

### `app/api/dashboard/trend/route.ts`
**Method:** GET
**Auth:** Required

**SQL:**
```sql
SELECT
  DATE_TRUNC('week', test_date) AS week_start,
  subject_id,
  AVG(mastery_level) AS avg_mastery
FROM academic_adaptive_tests
WHERE student_id = $1
  AND test_date >= NOW() - INTERVAL '5 weeks'
GROUP BY DATE_TRUNC('week', test_date), subject_id
ORDER BY week_start ASC, subject_id ASC
```

---

### `app/api/profile/route.ts`
**Method:** GET
**Auth:** Required

**SQL:**
```sql
SELECT
  s.id, s.full_name, s.nis, s.photo_url,
  s.gender, s.program,
  u.email,
  c.name AS class_name
FROM core_students s
JOIN core_users u ON s.user_id = u.id
LEFT JOIN core_student_class_histories h ON h.student_id = s.id AND h.status = 'active'
LEFT JOIN core_classes c ON h.class_id = c.id
WHERE s.id = $1
LIMIT 1
```

---

### General Try Out (TKA bank packages)

Fixed packages built from the imported question bank (`BANK_*` programs, scope `full`, `week_id IS NULL`). Not tied to a chapter or schedule. Seed with `scripts/import-tka-master.mjs` then `scripts/build-tka-packages.mjs` (INSERT ... ON CONFLICT DO NOTHING only, dry run by default, `--apply` to write).

- `app/api/tka/tryout-packages/route.ts` — `GET`: subjects and packages for the student's level (from the active enrollment) with attempts, best score, in-progress flag.
- `app/api/tka/tryout-packages/[formId]/start/route.ts` — `POST`: start or resume a package session. Item order and mc/multi option order are shuffled per session; the shuffle (`client_meta.perms`) is stored on `tka_sessions` so review can replay it. Answer key stays server-side in Redis.
- Answering, submitting and review reuse `app/api/tka/tryouts/[sessionId]/{answers,submit,review}` (the path param is the session id). Review applies `client_meta.perms` and returns the answer key in the shuffled order.
- Pages: `/tryout` (tabs Paket and Riwayat), `/tryout/[formId]` (runner, shared `components/tka/TryoutRunner.tsx`), `/tryout/[formId]/review`. `/tka/history` redirects to `/tryout?tab=riwayat`.
- Codes: package = `tka_tryout_forms.form_code` (e.g. `SD-MAT-P01`); question = `tka_items.legacy_key` (e.g. `SDMAT-1006`, max 20 chars).

## 14. Environment Variables

```bash
# .env.local

# NextAuth
NEXTAUTH_URL=https://student.kreativa.id
NEXTAUTH_SECRET=<32+ random chars>

# Google OAuth (from Google Cloud Console)
GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-xxx

# Neon PostgreSQL
DATABASE_URL=postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require

# Upstash Redis
UPSTASH_REDIS_REST_URL=https://xxx.upstash.io
UPSTASH_REDIS_REST_TOKEN=AXxx...

# App
NEXT_PUBLIC_APP_URL=https://student.kreativa.id
NEXT_PUBLIC_APP_NAME=Kreativa
```

---

## 15. Performance Patterns

### Optimistic UI for Quiz Submit

```typescript
// Client: evaluate locally to show feedback instantly
function handleSubmit(answer: string) {
  const localResult = evaluateLocally(answer, currentQuestion);
  showFeedbackInstant(localResult);   // < 16ms

  // Actual API call in background
  submitToAPI(answer).then(serverResult => {
    if (serverResult.isCorrect !== localResult) {
      correctFeedback(serverResult);  // reconcile (rare)
    }
    updateScore(serverResult.scoreGained);
  });
}
```

### Dashboard Parallel Data Fetching

```typescript
// page.tsx (Server Component)
const [stats, activity, trend] = await Promise.all([
  fetch('/api/dashboard/stats'),
  fetch('/api/dashboard/activity?days=7'),
  fetch('/api/dashboard/trend'),
]);
```

### Redis Pipeline for Leaderboard Update

```typescript
// After session end: use pipeline to batch Redis writes
const pipe = redis.pipeline();
pipe.zadd('leaderboard:global:alltime', { score: newTotal, member: `${id}:${name}` });
pipe.zadd(`leaderboard:${subjectId}:alltime`, { score: newTotal, member: `${id}:${name}` });
pipe.zincrby(`leaderboard:${subjectId}:weekly:${weekKey}`, sessionScore, `${id}:${name}`);
await pipe.exec();
```

---

## 16. Error Handling Standard

### API Route Template

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }

    // ... business logic ...

    return NextResponse.json({ data: result });
  } catch (err) {
    console.error('[route-name] error:', err);
    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
```

### Client-Side Error Handling

SWR error states must be handled in every component that fetches data. Show skeleton loaders, not blank screens.

---

## 17. Type Definitions

### `types/quiz.ts`

```typescript
export type QuestionType = 'multiple_choice' | 'true_false' | 'short_answer';

export type ChartType =
  | 'recharts_bar'
  | 'recharts_pie'
  | 'recharts_scatter'
  | 'recharts_line'
  | null;

export interface QuestionObject {
  id:               number;
  questionText:     string;
  questionType:     QuestionType;
  optionsJson:      string[];
  difficulty:       number;
  tag:              string;
  bloomsTaxonomy:   string | null;
  chartType:        ChartType;
  chartData:        unknown[] | null;
  illustrationUrl:  string | null;
  hintsJson:        string[] | null;
  subTopic:         string | null;
}

export interface SessionStats {
  questionNumber:  number;
  totalQuestions:  number;
  currentAbility:  number;
  masteryLevel:    string;
  streakCurrent:   number;
  totalScore:      number;
}

export interface SubmitResult {
  isCorrect:           boolean;
  correctAnswer:       string;
  explanation:         string;
  hints:               string[];
  scoreGained:         number;
  baseScore:           number;
  timeBonusApplied:    number;
  streakMultiplier:    number;
  newAbility:          number;
  masteryLevel:        string;
  streakCount:         number;
}
```

### `types/next-auth.d.ts`

```typescript
import 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      email:      string;
      name:       string;
      image:      string;
      studentId:  number;
      schoolId:   number;
      fullName:   string;
      photoUrl:   string;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    studentId: number;
    schoolId:  number;
    fullName:  string;
    photoUrl:  string;
  }
}
```
