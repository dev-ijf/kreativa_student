# ERD — Kreativa Adaptive Learning · Entity Relationship Document
**Version:** 1.0 · **Date:** May 2026
**Database:** Neon PostgreSQL (shared with admin panel repo — this app does not run migrations)

---

## 1. Overview

All tables below exist in the shared Neon PostgreSQL instance. Tables are grouped by ownership:
- **Read-only** — created and managed by the admin panel repo
- **Read-write** — created by admin panel repo, written by this student app
- **New (DDL provided to admin team)** — new tables required by this app, migrated by admin panel team

---

## 2. Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                           KREATIVA — NEON POSTGRESQL                                        │
│                                                                                             │
│  ┌──────────────┐          ┌──────────────────────┐        ┌───────────────────────────┐  │
│  │  core_users  │          │    core_students      │        │core_student_class_histories│  │
│  │──────────────│          │──────────────────────│        │───────────────────────────│  │
│  │ id (PK)      │◄────────┤ user_id (FK→users)   │◄──────┤ student_id (FK→students)  │  │
│  │ email        │          │ id (PK)               │        │ class_id (FK→classes)     │  │
│  │ full_name    │          │ school_id             │        │ level_grade_id             │  │
│  │ role         │          │ full_name             │        │ academic_year_id           │  │
│  │ school_id    │          │ nickname              │        │ status                     │  │
│  └──────────────┘          │ nis                   │        └───────────────────────────┘  │
│                            │ photo_url             │                  │                     │
│                            │ enrollment_status     │          ┌───────▼────────┐           │
│                            │ program               │          │  core_classes  │           │
│                            │ curriculum            │          │────────────────│           │
│                            └─────────┬─────────────┘          │ id (PK)        │           │
│                                      │                        │ school_id      │           │
│                                      │                        │ level_grade_id │           │
│                   ┌──────────────────┼───────────┐           │ name           │           │
│                   │                  │           │           └────────────────┘           │
│                   ▼                  ▼           ▼                                         │
│  ┌───────────────────────┐  ┌──────────────────────────┐  ┌──────────────────────────┐  │
│  │ academic_adaptive_    │  │ academic_adaptive_        │  │ student_correct_answers  │  │
│  │ tests                 │  │ questions                 │  │ (NEW — write by this app)│  │
│  │───────────────────────│  │──────────────────────────│  │──────────────────────────│  │
│  │ id (PK)               │◄─┤ adaptive_test_id (FK)    │  │ id (PK)                  │  │
│  │ student_id (FK)       │  │ id (PK)                  │  │ student_id (FK→students) │  │
│  │ subject_id (FK)       │  │ subject_id (FK)          │  │ bank_question_id (FK)    │  │
│  │ test_date             │  │ grade_band               │  │ subject_id               │  │
│  │ score                 │  │ difficulty               │  │ grade_band               │  │
│  │ mastery_level         │  │ question_text            │  │ answered_at              │  │
│  │ class_id              │  │ options_json             │  │                          │  │
│  │ academic_year_id      │  │ correct_answer           │  │ UNIQUE(student_id,       │  │
│  │ level_grade_id        │  │ student_answer           │  │        bank_question_id) │  │
│  │ started_at *          │  │ explanation              │  └──────────────────────────┘  │
│  │ ended_at *            │  │ bank_question_id (FK)    │                                 │
│  │ duration_seconds *    │  │ blooms_taxonomy          │  ┌──────────────────────────┐  │
│  │ speed_bonus *         │  │ chart_type               │  │ quiz_sessions            │  │
│  │ total_questions *     │  │ chart_data               │  │ (NEW — write by this app)│  │
│  │ correct_count *       │  │ is_correct *             │  │──────────────────────────│  │
│  │ streak_max *          │  │ time_spent_ms *          │  │ id (PK, uuid)            │  │
│  └───────────────────────┘  │ score_gained *           │  │ student_id (FK)          │  │
│              │              │ answered_at *            │  │ subject_id               │  │
│              │              └──────────────────────────┘  │ grade_band               │  │
│              │                         │                  │ started_at               │  │
│              ▼                         ▼                  │ ended_at                 │  │
│  ┌────────────────────┐  ┌────────────────────────────┐  │ current_ability          │  │
│  │ academic_subjects  │  │ academic_adaptive_         │  │ questions_done           │  │
│  │────────────────────│  │ questions_bank             │  │ correct_count            │  │
│  │ id (PK)            │  │────────────────────────────│  │ total_score              │  │
│  │ name               │  │ id (PK)                    │  │ streak_current           │  │
│  │ ...                │  │ subject_id (FK)            │  │ streak_max               │  │
│  └────────────────────┘  │ grade_band                 │  │ question_ids_shown[]     │  │
│                          │ difficulty                 │  │ status                   │  │
│                          │ question_text              │  └──────────────────────────┘  │
│                          │ options_json               │                                 │
│                          │ correct_answer             │                                 │
│                          │ explanation                │                                 │
│                          │ question_type              │                                 │
│                          │ chart_type                 │                                 │
│                          │ chart_data                 │                                 │
│                          │ hints_json                 │                                 │
│                          │ blooms_taxonomy            │                                 │
│                          │ sub_topic                  │                                 │
│                          │ illustration_url           │                                 │
│                          │ is_approved                │                                 │
│                          │ level_grade_id             │                                 │
│                          └────────────────────────────┘                                 │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

* = column requires ALTER TABLE by admin panel team
```

---

## 3. Table Definitions

### 3.1 `core_users` *(read-only)*

| Column | Type | Notes |
|---|---|---|
| id | int4 PK | Auto-increment |
| school_id | int4 | FK → school |
| full_name | varchar(100) | |
| email | varchar(100) | **Used for Google SSO matching** |
| password_hash | varchar(255) | Not used by this app |
| role | varchar(50) | 'student', 'teacher', etc. |
| created_at | timestamp | |

**Usage:** Email lookup on Google SSO sign-in to find matching student.

---

### 3.2 `core_students` *(read-only)*

| Column | Type | Notes |
|---|---|---|
| id | int4 PK | **studentId in JWT** |
| school_id | int4 | |
| user_id | int4 | FK → core_users |
| full_name | varchar(100) | |
| nickname | varchar(100) | |
| nis | varchar(20) | Student ID number |
| photo_url | text | Profile photo URL |
| enrollment_status | varchar(20) | Must be `'active'` to login |
| program | varchar(50) | Academic program |
| curriculum | varchar(50) | |

**Usage:** Student profile, name display, NIS on profile page.

---

### 3.3 `core_student_class_histories` *(read-only)*

| Column | Type | Notes |
|---|---|---|
| id | int4 PK | |
| student_id | int4 | FK → core_students |
| class_id | int4 | FK → core_classes |
| level_grade_id | int4 | |
| academic_year_id | int4 | |
| status | varchar(50) | `'active'` = current class |

**Usage:** Derive student's current grade band for question filtering.

**Query pattern:**
```sql
SELECT c.name AS class_name, h.level_grade_id
FROM core_student_class_histories h
JOIN core_classes c ON h.class_id = c.id
WHERE h.student_id = $1 AND h.status = 'active'
ORDER BY h.id DESC
LIMIT 1
```

---

### 3.4 `core_classes` *(read-only)*

| Column | Type | Notes |
|---|---|---|
| id | int4 PK | |
| school_id | int4 | |
| level_grade_id | int4 | |
| name | varchar(50) | e.g., "10A", "XI IPA 2" |

---

### 3.5 `academic_subjects` *(read-only)*

| Column | Type | Notes |
|---|---|---|
| id | bigint PK | **subjectId** throughout |
| name | varchar | "Math", "Science", etc. |

---

### 3.6 `academic_adaptive_questions_bank` *(read-only)*

The master question pool. Managed exclusively by the admin panel repo.

| Column | Type | Notes |
|---|---|---|
| id | bigint PK | `bank_question_id` referenced everywhere |
| subject_id | bigint | FK → academic_subjects |
| grade_band | varchar | e.g., "Grade 10-12" |
| difficulty | numeric | 0.00–1.00 (IRT difficulty parameter) |
| question_text | text | May contain LaTeX `$...$` |
| options_json | jsonb | `["A","B","C","D"]` or `[]` |
| correct_answer | varchar | String value of correct option |
| explanation | text | Shown after answer |
| lang | varchar | Language code |
| level_grade_id | int4 | |
| sub_topic | varchar | Topic label |
| blooms_taxonomy | varchar | "C1-Remember" … "C6-Create" |
| hints_json | jsonb | `["hint 1", "hint 2"]` |
| is_approved | bool | **Only `true` questions are served** |
| question_type | varchar | `'multiple_choice'` \| `'true_false'` \| `'short_answer'` |
| chart_type | varchar | `'recharts_bar'` \| `'recharts_pie'` \| `'recharts_scatter'` \| `'recharts_line'` \| null |
| chart_data | jsonb | Data array for chart rendering |
| wikipedia_keyword | varchar | For reference links |
| illustration_url | text | Image URL above question |

**Indexes needed (ask admin team if not present):**
```sql
CREATE INDEX IF NOT EXISTS idx_bank_subject_grade_diff
  ON academic_adaptive_questions_bank(subject_id, grade_band, difficulty)
  WHERE is_approved = true;
```

---

### 3.7 `academic_adaptive_tests` *(read-write)*

One record per quiz session per student.

| Column | Type | Existing? | Notes |
|---|---|---|---|
| id | bigint PK | ✅ | Auto-increment |
| student_id | int4 | ✅ | FK → core_students |
| subject_id | bigint | ✅ | FK → academic_subjects |
| test_date | timestamp | ✅ | DEFAULT NOW() |
| score | int4 | ✅ | Total session score |
| mastery_level | numeric(3,2) | ✅ | θ value at session end (0.00–1.00) |
| class_id | int4 | ✅ | |
| academic_year_id | int4 | ✅ | |
| level_grade_id | int4 | ✅ | |
| started_at | timestamp | ⚠️ New | Session start time |
| ended_at | timestamp | ⚠️ New | Session end time |
| duration_seconds | int4 | ⚠️ New | `ended_at - started_at` |
| speed_bonus | int4 | ⚠️ New | Total speed bonus awarded |
| total_questions | int4 | ⚠️ New | Number of questions shown |
| correct_count | int4 | ⚠️ New | Number answered correctly |
| streak_max | int4 | ⚠️ New | Highest streak achieved |

**Write pattern (session end):**
```sql
INSERT INTO academic_adaptive_tests
  (student_id, subject_id, score, mastery_level, class_id, academic_year_id,
   level_grade_id, started_at, ended_at, duration_seconds, total_questions,
   correct_count, streak_max)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
RETURNING id
```

---

### 3.8 `academic_adaptive_questions` *(read-write)*

Snapshot of every question shown to a student in a session, including their answer. This is the permanent record for test history review.

| Column | Type | Existing? | Notes |
|---|---|---|---|
| id | bigint PK | ✅ | |
| subject_id | bigint | ✅ | |
| grade_band | varchar | ✅ | |
| difficulty | numeric(3,2) | ✅ | |
| question_text | text | ✅ | Snapshot of question text |
| options_json | jsonb | ✅ | Snapshot of options |
| correct_answer | varchar | ✅ | |
| explanation | text | ✅ | |
| adaptive_test_id | int4 | ✅ | FK → academic_adaptive_tests |
| student_answer | varchar(255) | ✅ | What the student submitted |
| bank_question_id | bigint | ✅ | FK → academic_adaptive_questions_bank |
| sub_topic | varchar | ✅ | |
| blooms_taxonomy | varchar | ✅ | |
| hints_json | jsonb | ✅ | |
| question_type | varchar | ✅ | |
| chart_type | varchar | ✅ | |
| chart_data | jsonb | ✅ | |
| illustration_url | text | ✅ | |
| is_correct | bool | ⚠️ New | Whether student answered correctly |
| time_spent_ms | int4 | ⚠️ New | Milliseconds to answer |
| score_gained | int4 | ⚠️ New | Points awarded for this question |
| answered_at | timestamp | ⚠️ New | When answer was submitted |

**Write pattern (batch at session end):**
```sql
INSERT INTO academic_adaptive_questions
  (subject_id, grade_band, difficulty, question_text, options_json,
   correct_answer, explanation, adaptive_test_id, student_answer,
   bank_question_id, sub_topic, blooms_taxonomy, hints_json, question_type,
   chart_type, chart_data, illustration_url, is_correct, time_spent_ms,
   score_gained, answered_at)
SELECT * FROM UNNEST($1::int8[], $2::varchar[], ...) -- batch via UNNEST
```

---

### 3.9 `student_correct_answers` *(NEW — write by this app)*

Permanent no-repeat registry. One row per correct answer ever given by a student on a specific question.

| Column | Type | Notes |
|---|---|---|
| id | bigserial PK | |
| student_id | int4 | FK → core_students |
| bank_question_id | bigint | FK → academic_adaptive_questions_bank |
| subject_id | bigint | Denormalized for fast filtering |
| grade_band | varchar(20) | Denormalized for fast filtering |
| answered_at | timestamp | DEFAULT NOW() |

**Constraint:** `UNIQUE(student_id, bank_question_id)` — enforces no duplicates.

**Indexes:**
```sql
CREATE INDEX idx_sca_student_subject ON student_correct_answers(student_id, subject_id);
```

**Write pattern:**
```sql
INSERT INTO student_correct_answers
  (student_id, bank_question_id, subject_id, grade_band)
SELECT $1, unnest($2::bigint[]), $3, $4
ON CONFLICT (student_id, bank_question_id) DO NOTHING
```

**Read pattern (question exclusion):**
```sql
... AND b.id NOT IN (
  SELECT bank_question_id
  FROM student_correct_answers
  WHERE student_id = $1 AND subject_id = $2
)
```

---

### 3.10 `quiz_sessions` *(NEW — write by this app)*

Active session state. Redis is the primary store; this table is a durability backup.

| Column | Type | Notes |
|---|---|---|
| id | uuid PK | DEFAULT gen_random_uuid() |
| student_id | int4 | FK → core_students |
| subject_id | bigint | |
| grade_band | varchar(20) | |
| started_at | timestamp | DEFAULT NOW() |
| ended_at | timestamp | NULL until session ends |
| current_ability | numeric(5,4) | IRT θ, updated after each answer |
| questions_done | int4 | DEFAULT 0 |
| correct_count | int4 | DEFAULT 0 |
| total_score | int4 | DEFAULT 0 |
| streak_current | int4 | DEFAULT 0 |
| streak_max | int4 | DEFAULT 0 |
| question_ids_shown | bigint[] | Array of bank_question_ids shown |
| status | varchar(20) | `'active'` \| `'completed'` \| `'abandoned'` |

---

## 4. Key Relationships Summary

| Relationship | Type | Description |
|---|---|---|
| core_users → core_students | 1:N | One user account, one or more student records |
| core_students → core_student_class_histories | 1:N | Student can be in multiple classes over time |
| core_student_class_histories → core_classes | N:1 | Many histories per class |
| core_students → academic_adaptive_tests | 1:N | Student has many test sessions |
| academic_adaptive_tests → academic_adaptive_questions | 1:N | Each session has many question records |
| academic_adaptive_questions_bank → academic_adaptive_questions | 1:N | Bank question can appear in many sessions |
| core_students → student_correct_answers | 1:N | One per correctly-answered bank question |
| academic_adaptive_questions_bank → student_correct_answers | 1:N | |
| core_students → quiz_sessions | 1:N | Active session per student |

---

## 5. Critical Indexes (verify with admin panel team)

```sql
-- Already exist in admin panel schema (verify):
-- PRIMARY KEY indexes on all tables ✅

-- Needed for student app performance:
CREATE INDEX IF NOT EXISTS idx_bank_subject_grade_approved
  ON academic_adaptive_questions_bank(subject_id, grade_band, is_approved)
  WHERE is_approved = true;

CREATE INDEX IF NOT EXISTS idx_bank_subject_difficulty
  ON academic_adaptive_questions_bank(subject_id, difficulty)
  WHERE is_approved = true;

CREATE INDEX IF NOT EXISTS idx_tests_student_subject
  ON academic_adaptive_tests(student_id, subject_id);

CREATE INDEX IF NOT EXISTS idx_tests_student_date
  ON academic_adaptive_tests(student_id, test_date DESC);

CREATE INDEX IF NOT EXISTS idx_questions_test_id
  ON academic_adaptive_questions(adaptive_test_id);

CREATE INDEX IF NOT EXISTS idx_sca_student_subject
  ON student_correct_answers(student_id, subject_id);

CREATE INDEX IF NOT EXISTS idx_qs_student_status
  ON quiz_sessions(student_id, status);
```

---

## 6. Data Flow Diagrams

### 6.1 Question Delivery Flow

```
Student requests next question
  │
  ▼
Redis: GET session:{sessionId}
  → currentAbility = 0.41 → diffBand = "medium"
  │
  ▼
Redis: SRANDMEMBER cache:q:{subjectId}:{gradeBand}:medium COUNT 20
  → returns 20 random QuestionObjects from pool
  │
  ├─ CACHE MISS? → query Neon:
  │    SELECT id, question_text, ... FROM academic_adaptive_questions_bank
  │    WHERE subject_id=$1 AND grade_band=$2 AND difficulty BETWEEN 0.35 AND 0.65
  │    AND is_approved=true LIMIT 300
  │    → SET cache key with TTL 3600s → retry
  │
  ▼
Filter in application memory:
  - Remove IDs in session.questionIdsShown
  - Remove IDs in answered:{studentId}:{subjectId} via SMEMBERS
  │
  ▼
IRT: selectNextQuestion(0.41, candidates)
  → targetDiff = 0.41 + 0.05 + noise = ~0.47
  → pick question with difficulty closest to 0.47
  │
  ▼
Update session.questionIdsShown in Redis
  │
  ▼
Return question to client (NO correct_answer field)
```

### 6.2 Correct Answer Persistence Flow

```
Student submits correct answer
  │
  ▼
API: evaluate server-side
  isCorrect = true
  │
  ├─► Redis: SADD answered:{studentId}:{subjectId} {bankQuestionId}  [immediate]
  │
  ├─► Redis: UPDATE session (score, ability, streak)                  [immediate]
  │
  └─► Redis: APPEND to session.pendingCorrect array                   [immediate]

... more questions ...

Session ends (POST /api/quiz/session/end)
  │
  ▼
Neon: INSERT INTO student_correct_answers
  SELECT student_id, unnest(pendingCorrect), subject_id, grade_band
  ON CONFLICT DO NOTHING
  │
  ▼
Neon: INSERT INTO academic_adaptive_tests (session summary)
  │
  ▼
Neon: BATCH INSERT INTO academic_adaptive_questions (per-question snapshot)
  │
  ▼
Redis: pipeline ZADD leaderboard keys
  │
  ▼
Redis: DELETE session:{sessionId}
```

---

## 7. Redis Schema Detail

All Redis key patterns and their data types:

| Key | Type | TTL | Description |
|---|---|---|---|
| `cache:q:{sid}:{gb}:{band}` | String (JSON array) | 3600s | Question pool per subject/grade/difficulty |
| `answered:{studentId}:{subjectId}` | Set | 86400s | Correctly-answered bank_question_ids |
| `session:{sessionId}` | String (JSON) | 7200s | Active quiz session state |
| `leaderboard:global:alltime` | ZSet | none | All-subjects, all-time |
| `leaderboard:{sid}:alltime` | ZSet | none | Per-subject, all-time |
| `leaderboard:{sid}:weekly:{YYYY-WW}` | ZSet | 7 days | Per-subject, weekly |
| `leaderboard:{sid}:monthly:{YYYY-MM}` | ZSet | 35 days | Per-subject, monthly |
