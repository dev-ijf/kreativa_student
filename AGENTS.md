# AGENTS.md — Kreativa Adaptive Learning · Agent & AI Coding Rules
**Version:** 1.0 · **Date:** May 2026
**For:** Claude, Cursor, Copilot, or any AI coding agent working on this repository

---

## Purpose

This file defines the rules, constraints, and context that any AI coding agent must follow when working in this repository. Read this entire file before writing any code.

---

## 1. Project Identity

This is **kreativa-student-app** — a Next.js 14 student-facing web application for Kreativa Adaptive Learning. It is one of multiple apps in the Kreativa ecosystem:

| App | Repo | Responsibility |
|---|---|---|
| **This repo** | kreativa-student-app | Student-facing quiz, dashboard, leaderboard |
| Admin panel | kreativa-admin | Question bank management, teacher tools, DB migrations |
| Teacher app | kreativa-teacher | Teacher dashboards (separate) |
| Parent app | kreativa-parent | Parent progress views (separate) |

The Neon PostgreSQL database is **shared** across all these apps. This app is a **consumer** of the schema, not an owner.

---

## 2. Absolute Rules (never violate)

### 2.1 No ORM

```typescript
// ✅ ALWAYS use raw SQL via @neondatabase/serverless
import { query } from '@/lib/db';
const rows = await query<MyType>(
  `SELECT id, full_name FROM core_students WHERE id = $1`,
  [studentId]
);

// ❌ NEVER install or import an ORM
import { db } from '@/lib/drizzle';          // FORBIDDEN
import { PrismaClient } from '@prisma/client'; // FORBIDDEN
```

If you find yourself wanting to use an ORM, use `lib/db.ts` with a raw SQL query instead. Always.

### 2.2 No Database Migrations

**Never create, alter, or drop tables from this repository.**

```typescript
// ❌ NEVER do this
await query(`CREATE TABLE new_table (...)`);
await query(`ALTER TABLE academic_adaptive_tests ADD COLUMN ...`);
await query(`DROP TABLE ...`);
```

New tables and column additions are handled exclusively by the admin panel repo's migration system. If a table or column is missing, document it in `MISSING_SCHEMA.md` and communicate to the admin panel team with the DDL.

### 2.3 One Route Per File

```
// ✅ CORRECT structure
app/api/quiz/next/route.ts        ← GET only
app/api/quiz/submit/route.ts      ← POST only
app/api/quiz/session/start/route.ts ← POST only
app/api/quiz/session/end/route.ts   ← POST only

// ❌ NEVER combine
app/api/quiz/route.ts             ← multiple methods combined
```

Every API endpoint lives in its own `route.ts`. Even if two endpoints are closely related, they get separate files.

### 2.4 Never Expose `correct_answer` in Quiz Flow

The `correct_answer` field from `academic_adaptive_questions_bank` must **never** appear in the response of `/api/quiz/next`. It is only used server-side to evaluate the student's submission in `/api/quiz/submit`.

```typescript
// ✅ Correct: correct_answer fetched only in submit route
// ❌ Never: returning correct_answer in next route response
```

### 2.5 No Client-Side DB Access

`lib/db.ts` must only be imported in:
- API routes (`app/api/**/route.ts`)
- Server Components (only via server-side data functions)
- `lib/*.ts` utility files

Never import `lib/db.ts` in:
- Client components (`'use client'`)
- Hooks (`hooks/*.ts` — these run client-side)
- Page components that are client-side

### 2.6 Validate Session on Every API Route

```typescript
// Required boilerplate for every protected route
const session = await getServerSession(authOptions);
if (!session?.user?.studentId) {
  return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
}
const studentId = session.user.studentId; // always use this, not request body
```

Never trust `studentId` from the request body. Always get it from the verified session.

---

## 3. Engineering Patterns to Follow

### 3.1 SQL Patterns

```typescript
// ✅ Parameterized queries — always
await query(`SELECT id FROM core_students WHERE id = $1 AND school_id = $2`, [id, schoolId]);

// ✅ Always name columns explicitly
await query(`SELECT id, full_name, nis FROM core_students WHERE id = $1`, [id]);

// ✅ Always add LIMIT on potentially large result sets
await query(`SELECT ... FROM academic_adaptive_questions_bank WHERE ... LIMIT 300`);

// ✅ Use ON CONFLICT for idempotent inserts
await query(`
  INSERT INTO student_correct_answers (student_id, bank_question_id, subject_id, grade_band)
  VALUES ($1, $2, $3, $4)
  ON CONFLICT (student_id, bank_question_id) DO NOTHING
`, [studentId, questionId, subjectId, gradeBand]);

// ❌ Never string-interpolate user input into SQL
await query(`SELECT * FROM users WHERE email = '${email}'`); // SQL INJECTION RISK
```

### 3.2 Redis Patterns

```typescript
import { redis } from '@/lib/redis';

// Reading session
const sessionRaw = await redis.get(`session:${sessionId}`);
if (!sessionRaw) {
  return NextResponse.json({ error: 'Session not found', code: 'SESSION_EXPIRED' }, { status: 404 });
}
const session = typeof sessionRaw === 'string' ? JSON.parse(sessionRaw) : sessionRaw;

// Writing session (always set TTL)
await redis.setex(`session:${sessionId}`, 7200, JSON.stringify(updatedSession));

// Set operations for answered questions
await redis.sadd(`answered:${studentId}:${subjectId}`, bankQuestionId.toString());

// Sorted set for leaderboard
await redis.zadd(`leaderboard:global:alltime`, {
  score: newCumulativeScore,
  member: `${studentId}:${studentName}`,
});
```

### 3.3 Edge Runtime Pattern

```typescript
// Required at top of quiz hotpath files
export const runtime = 'edge';

// Edge runtime restrictions:
// - No Node.js built-ins (fs, path, crypto, etc.)
// - No dynamic imports
// - @neondatabase/serverless works ✅
// - @upstash/redis REST client works ✅
// - getServerSession works ✅
```

### 3.4 API Route Template

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { query } from '@/lib/db';

export async function GET(req: NextRequest) {
  try {
    // 1. Auth check
    const session = await getServerSession(authOptions);
    if (!session?.user?.studentId) {
      return NextResponse.json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, { status: 401 });
    }
    const studentId = session.user.studentId;

    // 2. Parse + validate inputs
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get('page') ?? '1');
    if (isNaN(page) || page < 1) {
      return NextResponse.json({ error: 'Invalid page', code: 'INVALID_INPUT' }, { status: 400 });
    }

    // 3. Query DB
    const rows = await query(
      `SELECT ... FROM ... WHERE student_id = $1 LIMIT 20 OFFSET $2`,
      [studentId, (page - 1) * 20]
    );

    // 4. Return
    return NextResponse.json({ data: rows, meta: { page } });

  } catch (err) {
    console.error('[route-name] error:', err);
    return NextResponse.json(
      { error: 'Internal server error', code: 'INTERNAL_ERROR' },
      { status: 500 }
    );
  }
}
```

---

## 4. File Naming & Location Rules

| Item | Location | Pattern |
|---|---|---|
| API routes | `app/api/{resource}/{action}/route.ts` | One method per file |
| Page components | `app/(student)/{page}/page.tsx` | One page per folder |
| Server-only libraries | `lib/` | No `'use client'` |
| Client hooks | `hooks/` | Always `'use client'` implied |
| Shared UI atoms | `components/ui/` | shadcn/ui components |
| Feature components | `components/{feature}/` | Co-located by feature |
| Type definitions | `types/` | One file per domain |
| Sound files | `public/sounds/` | `.mp3` format |

---

## 5. What to Check Before Writing Any Code

Before implementing anything, verify:

1. **Does a table or column exist?** → Check `erd.md` section 3. If marked ⚠️ New, it needs to be created by the admin panel team first.

2. **Is there already an API route for this?** → Check the file tree in `trd.md` section 3. Never create a duplicate.

3. **Is this a read or write operation?** → Read-only tables (see `erd.md` section 3) must never be written to from this app.

4. **Am I in an Edge Runtime file?** → If `export const runtime = 'edge'` is at the top, do not use Node.js APIs.

5. **Am I about to use an ORM?** → Stop. Use `lib/db.ts` with raw SQL.

---

## 6. Quiz Logic Rules

### Question Selection

The IRT question selection logic lives in `lib/irt/engine.ts`. Do not duplicate this logic in API routes — import from the engine.

```typescript
// Always import from the engine
import { updateAbility, getDiffBand, selectNextQuestion, getMasteryLevel } from '@/lib/irt/engine';
```

### Correct Answer Evaluation (Server-Side Only)

Answer evaluation always happens in `/api/quiz/submit/route.ts`. The correct answer is fetched from the DB in that route. Never evaluate correctness on the client side as the authoritative result.

Client-side evaluation is only for **optimistic UI** (show feedback instantly) — the server result is the source of truth.

### Session State Priority

Redis session state is the primary source during an active quiz. The `quiz_sessions` table in Neon is a durability backup written at session start and end, not on every question.

---

## 7. Dashboard Data Rules

The dashboard displays aggregated data derived from `academic_adaptive_tests` and `student_correct_answers`. Each dashboard section has its own dedicated API route:

| Dashboard Section | API Route |
|---|---|
| Hero stats (total tests, avg score) | `/api/dashboard/stats` |
| Weekly activity chart | `/api/dashboard/activity?days=7` |
| Mastery trend sparklines | `/api/dashboard/trend` |
| Recent tests list | `/api/history` (reused with limit=4) |
| Leaderboard mini | `/api/leaderboard?limit=3` (reused) |

Do not aggregate data inline in page components. Always go through the API routes.

---

## 8. Responsive Layout Rules

The layout is controlled by a `useBreakpoint()` hook:
- `isMobile`: < 640px → BottomNav + MobileBar
- `isTablet`: 640–1023px → TopNav
- `isDesktop`: ≥ 1024px → Sidebar

Layout shell lives in `app/(student)/layout.tsx`. Individual page components receive `bp` (breakpoint) as a prop and adapt their padding, grid columns, and font sizes accordingly.

**Do not use CSS media queries for layout switching** — use the `bp` prop from `useBreakpoint()` for consistency with the mockup.

---

## 9. Charts & Visualizations

### Pure SVG (no library) — Dashboard only
The following dashboard components render pure SVG, no Recharts:
- `SkillRadar.tsx` — hexagonal Bloom's radar
- `MasteryRing.tsx` — circular progress ring
- `ActivityChart.tsx` — weekly bar chart
- `TrendLine.tsx` — sparkline with gradient fill

Do not refactor these to use Recharts. They are intentionally dependency-free for performance.

### Recharts — Question charts only
Recharts is used only for question-embedded charts from `chart_type` / `chart_data` in the question bank:
- `recharts_bar` → `<BarChart>`
- `recharts_pie` → `<PieChart>`
- `recharts_scatter` → `<ScatterChart>`
- `recharts_line` → `<LineChart>`

Always wrap in `<ResponsiveContainer width="100%" height={220}>`.

---

## 10. Prohibited Actions

| Action | Why |
|---|---|
| `CREATE TABLE` / `ALTER TABLE` in this repo | Admin panel owns schema |
| Installing any ORM (Drizzle, Prisma, Sequelize, etc.) | Raw SQL only |
| Combining multiple endpoints in one `route.ts` | One route per file rule |
| Returning `correct_answer` from `/api/quiz/next` | Cheating prevention |
| Using `studentId` from request body | Session-based auth only |
| Using `localStorage` in Server Components | Client-only API |
| Using Node.js built-ins in Edge Runtime files | Not available in Edge |
| Running migrations from this repo | Admin panel team owns migrations |
| Making AI calls during quiz session | Zero AI latency requirement |
| Importing `lib/db.ts` in client components | Server-only |
| Using `fetch` without error handling | All fetches must have try/catch |

---

## 11. Adding a New API Route — Checklist

When an AI agent adds a new API route:

- [ ] Create a new folder under `app/api/`
- [ ] Create exactly one `route.ts` in that folder
- [ ] Add auth check at the top (copy standard template from `trd.md §6`)
- [ ] Validate all inputs before DB/Redis calls
- [ ] Use only `lib/db.ts` for database access
- [ ] Use only `lib/redis.ts` for Redis access
- [ ] Add `export const runtime = 'edge'` only if explicitly required
- [ ] Return standard JSON response shape
- [ ] Add try/catch with proper error response
- [ ] Add the new route to the route table in `trd.md §13`

---

## 12. Adding a New Page — Checklist

When an AI agent adds a new page:

- [ ] Create folder under `app/(student)/`
- [ ] Add `page.tsx` with server component by default
- [ ] If client interactivity needed: create a separate client component, import into page
- [ ] Page fetches data via `fetch('/api/...')` or parallel Promise.all
- [ ] Page passes `bp` breakpoint context to child components
- [ ] Add route to sidebar/topnav/bottomnav navigation arrays

---

## 13. Common Gotchas

**Redis returns string or object?**
Upstash REST client may return already-parsed objects for JSON values. Always handle both:
```typescript
const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
```

**Neon serverless in Edge Runtime:**
Use `import { neon } from '@neondatabase/serverless'` — this works in Edge. Do not use `pg` (Node.js only).

**`getServerSession` in Edge Runtime:**
Works, but JWT strategy must be used. Database strategy is not Edge-compatible.

**BigInt from Neon:**
PostgreSQL `bigint` comes back as a JavaScript `BigInt` from some drivers. Neon serverless returns them as numbers or strings depending on the value. Always convert: `Number(row.id)`.

**`SRANDMEMBER` returns strings:**
Redis SRANDMEMBER returns member IDs as strings even if stored as numbers. Always parse: `parseInt(id)`.

**Question pool cold start:**
If Redis cache is cold and the DB query for the question pool takes >500ms, the first question of a session may be slow. This is acceptable. Warm-up happens on `session/start` not on `quiz/next`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
