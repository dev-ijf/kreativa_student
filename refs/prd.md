# PRD — Kreativa Adaptive Learning · Student Web App
**Product Requirements Document**
**Version:** 3.0 · **Date:** May 2026 · **Status:** Engineering-Ready

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Goals & Success Metrics](#2-goals--success-metrics)
3. [Scope](#3-scope)
4. [Users & Personas](#4-users--personas)
5. [Authentication](#5-authentication)
6. [Screen Inventory & Flow](#6-screen-inventory--flow)
7. [Dashboard — FIFA-Inspired Player Card](#7-dashboard--fifa-inspired-player-card)
8. [Practice Screen](#8-practice-screen)
9. [Quiz Session](#9-quiz-session)
10. [Leaderboard](#10-leaderboard)
11. [Test History & Review](#11-test-history--review)
12. [Profile](#12-profile)
13. [IRT Adaptive Engine](#13-irt-adaptive-engine)
14. [Question Bank & No-Repeat Rules](#14-question-bank--no-repeat-rules)
15. [Scoring System](#15-scoring-system)
16. [Question Types](#16-question-types)
17. [Responsive Design System](#17-responsive-design-system)
18. [Animation & Sound](#18-animation--sound)
19. [Non-Functional Requirements](#19-non-functional-requirements)
20. [Feature Checklist by Phase](#20-feature-checklist-by-phase)

---

## 1. Executive Summary

Kreativa Adaptive Learning is a student-facing web application that implements **Item Response Theory (IRT)** to dynamically adjust question difficulty in real time based on each student's performance. The experience is inspired by the gamification approach of **Khan Academy** and **Duolingo**, with a player progression aesthetic inspired by **EA Sports FIFA** (player card, OVR score, skill radar).

**Tagline:** *Every student learns on their own path.*

### Non-Negotiable Principles

| # | Principle | Detail |
|---|---|---|
| 1 | **Zero AI latency during quiz** | Questions are served from the question bank (DB + Redis cache), never from a live AI call |
| 2 | **No-repeat on correct** | A question answered correctly is permanently excluded for that student in that subject |
| 3 | **Wrong answers can recur** | Questions answered incorrectly remain available in future sessions |
| 4 | **Speed affects score** | Time-to-answer is a scoring multiplier |
| 5 | **Instant feedback** | Animation + sound fires on every answer interaction |
| 6 | **No scheduled tests** | Students can start a session at any time |
| 7 | **Responsive** | Full fidelity on desktop (≥1024px), tablet (640–1023px), and mobile (<640px) |

### Out of Scope for This App

- Teacher dashboard → separate app / repo
- Parent dashboard → separate app / repo
- Admin panel / question bank editor → separate app / repo
- Email/password login
- Self-registration

---

## 2. Goals & Success Metrics

| Goal | Metric | Target |
|---|---|---|
| Question delivery speed | Time-to-first-question after session start | < 300ms |
| Next question speed | API response for `/quiz/next` (cache hit) | < 200ms |
| Zero correct-answer duplicates | % of correctly-answered questions that reappear | 0% |
| Session engagement | Average questions answered per session | ≥ 10 |
| Session completion | Sessions that reach the result screen | ≥ 70% |
| Mastery growth | Average mastery delta per session | +3–5% |
| Auth reliability | Google SSO login success rate | ≥ 99% |
| Mobile performance | Lighthouse mobile score | ≥ 85 |

---

## 3. Scope

**In scope:**

- Student login via Google SSO (NextAuth v4)
- Dashboard with FIFA-style player card, OVR, Skill Radar, weekly activity chart, mastery trend
- Practice screen with per-subject IRT ability display and Bloom's taxonomy breakdown
- Quiz engine: IRT adaptive, multiple question types, timer, streak, scoring
- Leaderboard: per subject, per time period, real-time from Redis
- Test History: list + full session review with explanations
- Profile: player stats, mastery rings, skill bars

**Deployment:** Vercel (student.kreativa.id)
**Database:** Neon PostgreSQL — shared with admin panel repo, **no migrations from this repo**
**Cache:** Upstash Redis

---

## 4. Users & Personas

### Primary: Active Student

- Age: 10–18
- Device: primarily smartphone, also tablet, occasionally desktop
- Motivation: improve score, beat classmates on leaderboard, achieve higher mastery
- Pain points: boring repetitive questions, not knowing where they stand
- Needs: instant feedback, visible progress, gamification

### Google Account Linkage

Students are pre-registered by school admin in the `core_students` + `core_users` tables. The Google email on their account must match `core_users.email`. If no match exists, login is rejected with a friendly error — no self-registration.

---

## 5. Authentication

**Provider:** Google OAuth 2.0 via NextAuth.js v4
**Strategy:** JWT (no database session)
**Credentials:** Google only — no email/password form

### Login Flow

```
Student opens student.kreativa.id
  → Middleware: no session → redirect /login
  → /login: single "Sign in with Google" button
  → Google OAuth popup/redirect
  → NextAuth signIn callback:
      SELECT s.id, s.full_name, s.school_id, sch.grade_band
      FROM core_students s
      JOIN core_users u ON s.user_id = u.id
      WHERE u.email = $1 AND s.enrollment_status = 'active'
    → Not found: return false → /login?error=not_registered
    → Found: enrich JWT with studentId, schoolId, gradeBand, fullName
  → Redirect /dashboard
```

### JWT Fields Added

```typescript
token.studentId  // core_students.id
token.schoolId   // core_students.school_id
token.gradeBand  // derived from active class
token.fullName   // core_students.full_name
token.photoUrl   // Google profile photo
```

### Route Protection

All routes under `/(student)/` protected by Next.js middleware. Public: `/login`, `/api/auth/**`.

---

## 6. Screen Inventory & Flow

```
/login
  ↓ Google SSO
/dashboard          ← FIFA player card, OVR, skill radar, weekly activity, trend, leaderboard mini
/practice           ← Subject list: mastery ring, IRT bar, bloom preview, start CTA
/practice/[subject] ← Pre-start → Active quiz → Feedback → Result
/leaderboard        ← Filtered by subject + period, podium, rank list, my position
/history            ← Session list
/history/[testId]   ← Full session review with per-question explanation
/profile            ← Player card (dark), stats, mastery rings, skill bars
```

---

## 7. Dashboard — FIFA-Inspired Player Card

The dashboard is the student's "player page" — not a repeat of the Practice screen.

### 7.1 Hero Band (dark)

Inspired by FIFA Ultimate Team player cards:

- Dark gradient background (`#0F1117 → #1A1D2E`) with radial dot grid texture
- Student avatar (Google photo or initials) with purple glow ring
- Name, grade, NIS
- **OVR badge** — large number (overall mastery across all subjects) styled exactly like FIFA's card: big white number on dark background
- Status badges: current mastery level (⚡ Mahir), rank (#12), best streak

**Quick stat strip below hero:**

| Total Tests | Soal Dijawab | Minggu Ini | Avg Score |
|---|---|---|---|
| From `academic_adaptive_tests` count | Sum of questions answered | Questions this week | Mean score |

### 7.2 Skill Map — Radar Chart

- SVG hexagonal radar (no chart library — pure SVG)
- 6 axes = Bloom's Taxonomy levels: C1 Remember, C2 Understand, C3 Apply, C4 Analyze, C5 Evaluate, C6 Create
- Data source: percentage of correctly-answered questions per Bloom level per subject
- Subject selector: clicking a subject tab updates the radar
- Companion: horizontal mini-bars for each C-level next to the radar

### 7.3 Mastery Rings per Subject

- 5 circular rings (one per subject)
- Percentage = `mastery_level` from latest `academic_adaptive_tests` per subject
- Clickable: selecting a ring populates the IRT ability panel below
- IRT panel shows: ability θ value, mastery level label, full bar, direct "Practice →" CTA

### 7.4 Weekly Activity Bar Chart

- 7-day bar chart (SVG, no library)
- X-axis: Mon–Sun, Y-axis: score per day
- Data: `academic_adaptive_tests.test_date` + `score` grouped by day
- Summary cards: total questions, best day score, active days

### 7.5 Mastery Trend Lines

- 3 sparkline trend lines (SVG): Math, Science, English
- 5-week rolling window
- Data: `mastery_level` aggregated per ISO week from `academic_adaptive_tests`

### 7.6 Recent Tests

- Last 4 sessions from `academic_adaptive_tests` with subject icon, date, score, mastery badge

### 7.7 Leaderboard Mini (dark card)

- Top 3 + student's own position
- Data from Redis ZSET `leaderboard:global:alltime`

---

## 8. Practice Screen

Distinct from Dashboard. Shows all subjects as rich cards.

Each subject card contains:
- Subject icon + name + level badge (🌱/⭐/🔥/⚡/👑)
- **Mastery ring** (circular SVG, IRT ability θ)
- **IRT ability bar** with θ value and label ("Menengah · θ = 0.41")
- **Bloom's mini bar columns** (6 vertical bars C1–C6)
- **Recent 3 scores** from `academic_adaptive_tests` for that subject
- CTA: "Start" or "Continue" button in subject color

---

## 9. Quiz Session

### 9.1 Pre-Start Screen

- Subject icon + name
- Current mastery ring
- Session info: ~10 questions, 60s per question, IRT Adaptive
- Sound toggle (persisted to localStorage)
- "Mulai Sekarang" button

### 9.2 Active Quiz

**Sticky header (all breakpoints):**
- Back button → subject name
- Progress pill: Q3/10
- Streak badge: 🔥 N× (visible when streak ≥ 3)
- IRT ability: ↑ 46% (updates after each answer)
- Sound toggle

**Timer bar:**
- Full-width progress bar below header
- Animates from 100% → 0% over 60 seconds
- Color: brand purple → amber (20s) → red (10s) + pulse
- On timeout: auto-submit as incorrect

**Question card:**
- Tag badges: subject tag, Bloom's level, difficulty value
- Question text (KaTeX rendered if LaTeX detected)
- Chart or illustration (if `chart_type` or `illustration_url` present)
- Answer input (type-dependent, see §16)
- Timer countdown text + Submit button

### 9.3 Feedback State

After submit, card border changes color (green/red), and a feedback banner appears:
- ✓ Benar! / ✗ Kurang tepat
- Streak count if correct
- Score breakdown: `+N pts` with time bonus detail
- Correct answer highlight (wrong answer crossed)
- Explanation panel (expandable, always visible on wrong)
- Hints accordion
- "Soal Berikutnya →" button

### 9.4 Result Screen

- Celebration emoji + animation
- Total score, correct count, max streak, final mastery%
- Main CTAs: "Main Lagi" / "Ke Dashboard"

---

## 10. Leaderboard

### Filters

- **Subject tabs:** Semua, Math, Science, English, Art, History
- **Period tabs:** Semua waktu, Minggu ini, Bulan ini
- **Search:** real-time name filter

### Layout

- Top 3 podium: silver (2) · gold (1) · bronze (3) — with avatar, name, level badge, score
- Rank 4+: compact list with rank number, avatar, name, level badge, score
- Student's own position: always visible, sticky at bottom if not in top visible range, highlighted in brand blue

### Data Source

Redis sorted sets:
- `leaderboard:{subjectId}:alltime` — cumulative
- `leaderboard:{subjectId}:weekly:{YYYY-WW}` — TTL 7 days
- `leaderboard:{subjectId}:monthly:{YYYY-MM}` — TTL 35 days
- `leaderboard:global:alltime` — cross-subject

Updated after every session end via `ZADD` / `ZINCRBY`.

---

## 11. Test History & Review

### History List

- Cards: subject icon + name, date, score, mastery badge
- Sorted: newest first, paginated
- Tap → detail

### Session Detail

For each question in the session:
- Number badge (green ✓ / red ✗)
- Question text (truncated, expandable)
- Tag: subject, Bloom's, score gained
- "Jawabanmu" vs "Jawaban benar" — color coded
- Explanation accordion (always visible)

Data from: `academic_adaptive_questions` (student answers snapshot) + `academic_adaptive_tests` (session metadata)

---

## 12. Profile

### Hero Band (dark, same style as Dashboard)

- Avatar, name, grade, NIS, email
- OVR, mastery level badge, rank, streak badge

### Stats Row

Total Tests | Soal Dijawab | Best Streak | Avg Mastery

### Skill Overview

- Mastery rings for all subjects with labels
- Full-width mastery bars per subject (with IRT θ label)

---

## 13. IRT Adaptive Engine

### Ability Score (θ)

- Range: 0.0 (absolute beginner) → 1.0 (expert)
- Default for new student: 0.5
- Source: `academic_adaptive_tests.mastery_level` (latest per subject)
- Stored in Redis session during active quiz

### Update Formula

```
if correct:
  gain = LEARNING_RATE × (1 - θ) × (0.3 + difficulty × 0.7)
  new_θ = min(1.0, θ + gain)

if incorrect:
  loss = LEARNING_RATE × θ × (0.3 + (1 - difficulty) × 0.7)
  new_θ = max(0.0, θ - loss)

LEARNING_RATE = 0.12
```

### Next Question Selection

Target difficulty = θ + 0.05 (slightly above ability, optimal challenge zone)
With ±0.08 noise to prevent monotony.
Select question from candidate pool whose difficulty is closest to target.

### Mastery Levels

| θ Range | Level | Icon | Color |
|---|---|---|---|
| 0.00–0.20 | Foundational | 🌱 | Gray |
| 0.20–0.40 | Basic | ⭐ | Blue |
| 0.40–0.60 | Menengah | 🔥 | Amber |
| 0.60–0.80 | Mahir | ⚡ | Purple |
| 0.80–1.00 | Expert | 👑 | Gold |

---

## 14. Question Bank & No-Repeat Rules

### Business Rules

```
CORRECT ANSWER:
  → INSERT INTO student_correct_answers (student_id, bank_question_id, subject_id)
       ON CONFLICT DO NOTHING
  → SADD answered:{studentId}:{subjectId} {bankQuestionId}   [Redis]
  → This question NEVER appears again for this student in this subject
  → Next question: higher difficulty

INCORRECT ANSWER:
  → No insert to student_correct_answers
  → No Redis update
  → This question CAN appear in future sessions
  → Next question: same or lower difficulty

TIMEOUT (timer reaches 0):
  → Treated as incorrect
  → No insert to student_correct_answers
```

### Question Exclusion Logic (in order)

1. Exclude all `bank_question_id`s in `student_correct_answers` for this student + subject
2. Exclude all question IDs already shown in this session
3. From remaining: filter by difficulty band (target θ ± 0.20)
4. Sort by `ABS(difficulty - target_θ)` ascending → take top 10
5. Apply ±noise and select 1

### Pool Exhaustion Handling

If no questions remain in current difficulty band:
1. Expand range by ±0.10 on each side
2. Repeat up to 3 expansions
3. If truly exhausted: show "🏆 Kamu sudah menguasai semua soal di level ini!" screen

---

## 15. Scoring System

### Formula

```
base_score   = round(difficulty × 100)       // max 100

time_bonus   = if timeLeft > 50 → 0.50
               if timeLeft > 40 → 0.30
               if timeLeft > 20 → 0.10
               else             → 0.00

streak_mult  = if streak ≥ 10 → 2.00
               if streak ≥ 5  → 1.50
               if streak ≥ 3  → 1.25
               else           → 1.00

final_score  = round(base_score × (1 + time_bonus) × streak_mult)
```

### Scoring Examples

| Difficulty | Answer | Time Left | Streak | Score |
|---|---|---|---|---|
| 0.80 | Correct | 52s | 5× | `80 × 1.5 × 1.5 = 180` |
| 0.50 | Correct | 35s | 0× | `50 × 1.1 × 1.0 = 55` |
| 1.00 | Correct | 45s | 10× | `100 × 1.3 × 2.0 = 260` |
| 0.60 | Wrong | — | — | `0` |

### Streak Rules

- Increments +1 per consecutive correct answer
- Resets to 0 on any wrong answer or timeout
- Milestones with animation: 3🔥, 5⚡, 10👑

---

## 16. Question Types

All sourced from `academic_adaptive_questions_bank.question_type`.

### `multiple_choice`
- 4 options from `options_json` array
- Answer: index match to `correct_answer`
- UI: 2×2 grid of buttons, min-height 52px (mobile), letter badge A/B/C/D

### `true_false`
- No options_json (empty array)
- Answer: `"true"` or `"false"` compared to `correct_answer`
- UI: 2 large buttons "✓ TRUE" / "✗ FALSE", min-height 62px (mobile)

### `short_answer`
- No options_json
- Answer: string compared with trim + lowercase, float tolerance ±0.01
- UI: text input field, number keyboard hint if answer is numeric

### With Chart (`chart_type` present)
- `recharts_bar`, `recharts_pie`, `recharts_scatter`, `recharts_line` → Recharts component
- Chart data from `chart_data` JSONB field
- Always `<ResponsiveContainer width="100%" height={220}>`

### With Illustration (`illustration_url` present)
- Rendered as `<Image>` above question text

### With LaTeX (`$...$` or `$$...$$` in text)
- Rendered with `react-katex`

---

## 17. Responsive Design System

### Breakpoints

| Name | Width | Layout | Navigation |
|---|---|---|---|
| Mobile | < 640px | Single column | Bottom tab bar + mobile top bar |
| Tablet | 640–1023px | Wider single column | Top navbar (all items inline) |
| Desktop | ≥ 1024px | Sidebar + content | Left sidebar 220px fixed |

### Mobile Navigation

- Bottom: fixed 5-tab nav (Dashboard, Practice, Leaderboard, History, Profile)
- Top: 50px bar with page title and avatar
- Quiz screen: has own sticky header, bottom nav stays visible

### Touch Targets (Mobile)

- All answer buttons: `minHeight: 52px`
- True/False buttons: `minHeight: 62px`
- Bottom nav items: `minWidth: 44px, minHeight: 44px`

### Typography (responsive)

- Question text: 14px (mobile), 15px (tablet+)
- OVR number: 36px (mobile), 48px (desktop)
- Metric values: 22px (mobile), 26px (desktop)

---

## 18. Animation & Sound

### Sound (Howler.js)

Toggle: 🔊/🔇 button in quiz header. State persisted in localStorage key `kreativa_sound`.

| Event | File |
|---|---|
| Correct answer | `correct.mp3` |
| Wrong answer | `wrong.mp3` |
| Streak 3 | `streak-3.mp3` |
| Streak 5 | `streak-5.mp3` |
| Streak 10 | `streak-10.mp3` |
| Session complete | `complete.mp3` |
| Mastery level up | `level-up.mp3` |

### Animations (Framer Motion + canvas-confetti)

| Trigger | Animation |
|---|---|
| Select answer | `scale: 0.97→1.0` spring |
| Correct | Card border → green, +N pts float up & fade |
| Wrong | Card shake (translateX ±8px, 3 cycles) + red border |
| Streak 3 | Streak badge bounce in |
| Streak 5 | Confetti burst (canvas-confetti) |
| Streak 10 | Full confetti + fanfare |
| New question | Slide in from right (x: 40→0, opacity 0→1) |
| Timer < 10s | Bar pulse red |
| Session result | Full-screen celebration overlay |

---

## 19. Non-Functional Requirements

| Requirement | Target | Implementation |
|---|---|---|
| `/quiz/next` response | < 200ms p95 | Upstash Redis pool + Vercel Edge |
| `/quiz/submit` response | < 150ms p95 | Edge + async Neon write |
| Dashboard load | < 800ms | SSR + parallel queries |
| Leaderboard | < 300ms | Redis ZSET |
| History list | < 600ms | Neon paginated query |
| Offline | Not supported | — |
| Auth session duration | 30 days | JWT maxAge |
| HTTPS | Always | Vercel enforced |
| Rate limit | 60 req/min per student | Upstash rate limit middleware |

### Optimistic UI

Submit → show feedback immediately from local evaluation → API call in background → reconcile if mismatch (rare edge case).

---

## 20. Feature Checklist by Phase

### Phase 1 — Core (Sprint 1–2)
- [ ] NextAuth v4 + Google SSO + student email lookup
- [ ] Middleware route protection
- [ ] Custom login page
- [ ] Dashboard: hero band, OVR, quick stats
- [ ] Dashboard: mastery rings + subject selector
- [ ] Dashboard: skill radar (SVG)
- [ ] Dashboard: weekly activity chart (SVG)
- [ ] Practice screen: subject cards with IRT display
- [ ] Quiz engine: IRT loop (multiple_choice only)
- [ ] Scoring: base + time bonus + streak
- [ ] No-repeat logic: Redis SET + Neon batch write
- [ ] Session start/end API
- [ ] Leaderboard page + Redis ZSET
- [ ] Responsive: mobile bottom nav + tablet top nav + desktop sidebar

### Phase 2 — Question Types + Engagement (Sprint 3–4)
- [ ] True/False question type
- [ ] Short answer question type
- [ ] Recharts integration (bar, pie, scatter, line)
- [ ] KaTeX math rendering
- [ ] Timer visual + timeout auto-submit
- [ ] Sound system (Howler.js)
- [ ] Streak badges + confetti animations
- [ ] Mastery trend sparklines on dashboard
- [ ] Recent tests on dashboard
- [ ] Leaderboard mini on dashboard
- [ ] Test History: list + session detail

### Phase 3 — Polish (Sprint 5–6)
- [ ] Illustration image rendering
- [ ] Bloom's taxonomy mini bars on Practice cards
- [ ] Pool exhaustion handling screen
- [ ] Profile page: dark hero + mastery rings + skill bars
- [ ] PWA manifest (installable on mobile)
- [ ] Lighthouse mobile ≥ 85
- [ ] Sentry error tracking
- [ ] Rate limiting (Upstash)

### Phase 4 — Hardening (Sprint 7)
- [ ] Session validation (anti-replay)
- [ ] Analytics (Plausible/PostHog)
- [ ] Cross-device UAT (Android Chrome, iOS Safari, iPad, Desktop)
- [ ] Accessibility audit
- [ ] Load test: 100 concurrent users
