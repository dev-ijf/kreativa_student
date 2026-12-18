// Imports the "tka-master-soal" question bank into tka_items (INSERT ... ON CONFLICT DO NOTHING only).
//
//   node --env-file=.env.local scripts/import-tka-master.mjs            # dry run (default, writes nothing)
//   node --env-file=.env.local scripts/import-tka-master.mjs --apply    # real run, one transaction
//   TKA_IMPORT_DATABASE_URL=<neon branch url> ...                       # point at a test branch first
//
// No DELETE / UPDATE / TRUNCATE / DROP / ALTER: see scripts/lib/tka-db.mjs guard.
import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';
import { connect, run, parseArgs, countRows, LEVELS, SUBJECTS, programCode } from './lib/tka-db.mjs';

const args = parseArgs(process.argv.slice(2));

// ── text -> safe HTML (KaTeX pre-rendered; the app already loads katex.min.css) ──────────────
const HTML_TAG = /<\/?(div|table|thead|tbody|tr|td|th|sup|sub|i|b|br|span|p|ul|li|em|strong)\b/i;
const MATH = /\$\$([^$]+)\$\$|\$(?=\S)((?:[^$\\]|\\.)+?)(?<=\S)\$(?!\d)/g;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function toHtml(text) {
  const raw = String(text ?? '');
  const hasHtml = HTML_TAG.test(raw);
  let out = '';
  let last = 0;
  const plain = (s) => {
    if (hasHtml) return s.replace(/\n{2,}/g, '<br><br>').replace(/\n/g, ' ');
    return esc(s).replace(/\n/g, '<br>');
  };
  for (const m of raw.matchAll(MATH)) {
    out += plain(raw.slice(last, m.index));
    const display = m[1] !== undefined;
    out += katex.renderToString((m[1] ?? m[2]).trim(), { throwOnError: false, output: 'html', displayMode: display });
    last = m.index + m[0].length;
  }
  out += plain(raw.slice(last));
  return out;
}

const clip = (s, n) => (s.length <= n ? s : s.slice(0, n - 1) + '…');
const numOf = (id) => /(\d+)$/.exec(id)?.[1] ?? null;

function convert(q, level, subjCode) {
  const num = numOf(q.id);
  if (!num) throw new Error(`id without number: ${q.id}`);
  let stem = toHtml(q.q);
  if (q.svg) stem += `<div class="tka-figure" style="margin:12px 0;max-width:100%;overflow-x:auto">${q.svg}</div>`;
  if (q.image) {
    stem += `<div class="tka-figure" style="margin:12px 0"><img src="${esc(q.image)}" alt="${esc(q.imageAlt ?? '')}" style="max-width:100%;height:auto;border-radius:8px" loading="lazy" /></div>`;
  }

  let itemType, options, answer;
  if (q.type === 'matrix') {
    itemType = 'tf_multi';
    options = q.rows.map((r) => toHtml(r.text));
    answer = { values: q.rows.map((r) => r.answer === 0) }; // column 0 = Benar / first label
    if (!(q.columns[0] === 'Benar' && q.columns[1] === 'Salah')) {
      stem += `<p style="margin-top:8px"><b>Pilih "Benar" jika ${esc(q.columns[0])}; pilih "Salah" jika ${esc(q.columns[1])}.</b></p>`;
    }
  } else if (q.type === 'multi') {
    itemType = 'multi';
    options = q.options.map((o) => toHtml(o));
    answer = { indexes: [...q.correct].sort((a, b) => a - b) };
  } else {
    itemType = 'mc';
    options = q.options.map((o) => toHtml(o));
    answer = { index: Number(q.correct) };
  }
  return {
    legacyKey: `${level.code}${subjCode}-${num}`,
    itemType,
    stem,
    options,
    answer,
    steps: q.explain ? [toHtml(q.explain)] : [],
    cognitive: itemType === 'mc' ? 'T' : 'B',
    unit: String(q.unit ?? 'Umum'),
    kompetensi: String(q.kompetensi ?? q.subKompetensi ?? 'Umum'),
  };
}

// ── load source ──────────────────────────────────────────────────────────────────────────────
const files = [];
for (const lv of Object.keys(LEVELS)) {
  const dir = path.join(args.src, lv);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const slug = f.replace(/\.json$/, '');
    if (!SUBJECTS[slug]) throw new Error(`Unknown subject file ${lv}/${f}`);
    files.push({ lv, slug, data: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) });
  }
}

// ── images ───────────────────────────────────────────────────────────────────────────────────
function copyImages() {
  const from = path.join(args.src, 'images', 'tka-master');
  const to = path.join(process.cwd(), 'public', 'images', 'tka-master');
  let n = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (!e.name.startsWith('.')) {
        const dest = path.join(to, path.relative(from, p));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        if (!fs.existsSync(dest)) { fs.copyFileSync(p, dest); n++; } // never overwrite
      }
    }
  };
  if (fs.existsSync(from)) walk(from);
  return n;
}

// ── database ─────────────────────────────────────────────────────────────────────────────────
const pool = connect();
const client = await pool.connect();
const summary = [];
try {
  const before = await countRows(client);
  await run(client, 'BEGIN');

  const lvRows = (await run(client, 'SELECT id, code FROM tka_levels')).rows;
  const levelId = Object.fromEntries(lvRows.map((r) => [r.code, r.id]));

  for (const [slug, [code, nameId, nameEn, family]] of Object.entries(SUBJECTS)) {
    await run(
      client,
      `INSERT INTO tka_subjects (code, name_id, name_en, family, is_active, sort_order)
       VALUES ($1, $2, $3, $4, true, 100) ON CONFLICT (code) DO NOTHING`,
      [code, nameId, nameEn, family]
    );
  }
  const subjId = Object.fromEntries((await run(client, 'SELECT id, code FROM tka_subjects')).rows.map((r) => [r.code, r.id]));

  for (const { lv, slug, data } of files) {
    const level = LEVELS[lv];
    const [subjCode, subjName] = SUBJECTS[slug];
    const pCode = programCode(lv, slug);

    await run(
      client,
      `INSERT INTO tka_programs (code, name, subject_id, level_id, cognitive_scale, xp_rules, star_rules, mastery_rules, total_weeks, status)
       SELECT $1, $2, $3, $4, cognitive_scale, xp_rules, star_rules, mastery_rules, 1, 'published'
       FROM tka_programs WHERE code = 'SD_MAT_MISI90'
       ON CONFLICT (code) DO NOTHING`,
      [pCode, `Bank Try Out TKA ${level.code} ${subjName}`, subjId[subjCode], levelId[level.code]]
    );
    const programId = (await run(client, 'SELECT id FROM tka_programs WHERE code = $1', [pCode])).rows[0].id;

    const items = data.questions.map((q) => convert(q, level, subjCode));
    const keys = new Set();
    for (const it of items) {
      if (keys.has(it.legacyKey)) throw new Error(`duplicate key ${it.legacyKey} in ${lv}/${slug}`);
      if (it.legacyKey.length > 20) throw new Error(`key too long ${it.legacyKey}`);
      keys.add(it.legacyKey);
    }

    // skill groups (unit) and skills (kompetensi)
    const units = [...new Set(items.map((i) => i.unit))];
    for (const [ui, unit] of units.entries()) {
      await run(
        client,
        `INSERT INTO tka_skill_groups (program_id, code, name, sort_order, in_blueprint)
         VALUES ($1, $2, $3, $4, true) ON CONFLICT (program_id, code) DO NOTHING`,
        [programId, `U${String(ui + 1).padStart(2, '0')}`, clip(unit, 120), ui]
      );
    }
    const groupId = Object.fromEntries(
      (await run(client, 'SELECT id, code FROM tka_skill_groups WHERE program_id = $1', [programId])).rows.map((r) => [r.code, r.id])
    );
    const skillKey = (it) => `${it.unit}\u0000${it.kompetensi}`;
    const pairs = [...new Map(items.map((i) => [skillKey(i), i])).values()];
    const perUnit = new Map();
    for (const it of pairs) {
      const ui = units.indexOf(it.unit);
      const n = (perUnit.get(ui) ?? 0) + 1;
      perUnit.set(ui, n);
      await run(
        client,
        `INSERT INTO tka_skills (skill_group_id, code, name, sort_order)
         VALUES ($1, $2, $3, $4) ON CONFLICT (skill_group_id, code) DO NOTHING`,
        [groupId[`U${String(ui + 1).padStart(2, '0')}`], `K${String(n).padStart(2, '0')}`, clip(it.kompetensi, 120), n]
      );
    }
    const skillRows = (
      await run(
        client,
        `SELECT s.id, s.code, g.code AS gcode FROM tka_skills s JOIN tka_skill_groups g ON g.id = s.skill_group_id WHERE g.program_id = $1`,
        [programId]
      )
    ).rows;
    const skillId = Object.fromEntries(skillRows.map((r) => [`${r.gcode}/${r.code}`, r.id]));
    const unitPairs = new Map();
    for (const it of pairs) {
      const ui = units.indexOf(it.unit);
      const k = (unitPairs.get(ui)?.size ?? 0) + 1;
      if (!unitPairs.has(ui)) unitPairs.set(ui, new Map());
      unitPairs.get(ui).set(skillKey(it), `U${String(ui + 1).padStart(2, '0')}/K${String(k).padStart(2, '0')}`);
    }

    const before1 = (await run(client, 'SELECT count(*)::int AS n FROM tka_items WHERE program_id = $1', [programId])).rows[0].n;
    for (let i = 0; i < items.length; i += 50) {
      const chunk = items.slice(i, i + 50);
      const rowsSql = chunk.map((it, j) => {
        const b = j * 9;
        return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}::jsonb, $${b + 7}::jsonb, $${b + 8}::jsonb, $${b + 9}, 'tryout', 'import', 'approved')`;
      });
      const flat = chunk.flatMap((it) => {
        const ui = units.indexOf(it.unit);
        return [
          programId, skillId[unitPairs.get(ui).get(skillKey(it))], it.cognitive, it.itemType, it.stem,
          JSON.stringify(it.options), JSON.stringify(it.answer), JSON.stringify(it.steps), it.legacyKey,
        ];
      });
      await run(
        client,
        `INSERT INTO tka_items
           (program_id, skill_id, cognitive_level, item_type, stem_html, options_json, answer_json, steps_json, legacy_key, usage, source, status)
         VALUES ${rowsSql.join(', ')}
         ON CONFLICT (program_id, legacy_key) DO NOTHING`,
        flat
      );
    }
    const after1 = (await run(client, 'SELECT count(*)::int AS n FROM tka_items WHERE program_id = $1', [programId])).rows[0].n;
    summary.push(`${pCode.padEnd(18)} source=${String(items.length).padStart(4)} inserted=${String(after1 - before1).padStart(4)} groups=${units.length} skills=${pairs.length}`);
  }

  const after = await countRows(client);
  console.log(summary.join('\n'));
  console.log('\nRow counts (before -> after):');
  for (const t of Object.keys(before)) console.log(`  ${t.padEnd(24)} ${before[t]} -> ${after[t]}`);

  // Guard: tables this script must never grow
  for (const t of ['tka_enrollments', 'tka_sessions', 'tka_responses', 'tka_tryout_schedules', 'tka_tryout_blueprints', 'tka_tryout_forms', 'tka_tryout_form_items']) {
    if (after[t] !== before[t]) throw new Error(`Unexpected change in ${t}`);
  }

  if (args.apply) {
    await run(client, 'COMMIT');
    console.log(`\nAPPLIED. Images copied: ${copyImages()}`);
  } else {
    await run(client, 'ROLLBACK');
    console.log('\nDRY RUN: rolled back, nothing was written. Re-run with --apply.');
  }
} catch (e) {
  try { await run(client, 'ROLLBACK'); } catch { /* ignore */ }
  console.error('FAILED, rolled back:', e);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
