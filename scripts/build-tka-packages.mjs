// Builds fixed Try Out packages (blueprint + form + form_items) from the imported bank programs.
// INSERT ... ON CONFLICT DO NOTHING only. Packages that already exist are left untouched.
//
//   node --env-file=.env.local scripts/build-tka-packages.mjs            # dry run
//   node --env-file=.env.local scripts/build-tka-packages.mjs --apply
//
// Package size per level lives in scripts/lib/tka-db.mjs (LEVELS). Items are dealt round-robin
// over units (shuffled with a fixed seed), so each package gets a proportional share of every unit.
import { connect, run, parseArgs, countRows, LEVELS } from './lib/tka-db.mjs';

const args = parseArgs(process.argv.slice(2));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const pool = connect();
const client = await pool.connect();
try {
  const before = await countRows(client);
  await run(client, 'BEGIN');

  const programs = (
    await run(
      client,
      `SELECT p.id, p.code, p.name, l.code AS level_code
       FROM tka_programs p JOIN tka_levels l ON l.id = p.level_id
       WHERE p.code LIKE 'BANK\\_%' ORDER BY p.code`
    )
  ).rows;

  const lines = [];
  for (const p of programs) {
    const lv = Object.values(LEVELS).find((l) => l.code === p.level_code);
    const items = (
      await run(
        client,
        `SELECT i.id, g.sort_order AS unit_order
         FROM tka_items i
         JOIN tka_skills s ON s.id = i.skill_id
         JOIN tka_skill_groups g ON g.id = s.skill_group_id
         WHERE i.program_id = $1 AND i.status = 'approved' AND i.usage = 'tryout'
         ORDER BY g.sort_order, i.id`,
        [p.id]
      )
    ).rows;

    const k = Math.floor(items.length / lv.size);
    if (k === 0) { lines.push(`${p.code.padEnd(18)} items=${items.length} -> no package (fewer than ${lv.size})`); continue; }

    const rand = rng(p.id * 7919);
    const byUnit = new Map();
    for (const it of items) {
      if (!byUnit.has(it.unit_order)) byUnit.set(it.unit_order, []);
      byUnit.get(it.unit_order).push(it.id);
    }
    // deal round-robin, continuing the pointer across units so remainders spread evenly
    const pkgs = Array.from({ length: k }, () => []);
    let ptr = 0;
    for (const unit of [...byUnit.keys()].sort((a, b) => a - b)) {
      for (const id of shuffle(byUnit.get(unit), rand)) {
        const target = pkgs[ptr % k];
        ptr++;
        if (target.length < lv.size) target.push(id);
        else { // package full: find the next one with room, otherwise the item stays unused
          const room = pkgs.find((x) => x.length < lv.size);
          if (room) room.push(id);
        }
      }
    }

    let created = 0;
    for (let n = 0; n < k; n++) {
      const nn = String(n + 1).padStart(2, '0');
      const bpCode = `P${nn}`;
      const formCode = `${p.level_code}-${p.code.replace(/^BANK_[A-Z]+_/, '')}-P${nn}`;
      const bp = await run(
        client,
        `INSERT INTO tka_tryout_blueprints
           (program_id, week_id, code, name, scope, total_items, duration_min, feedback_mode, scoring_rule, review_policy,
            allow_retake, shuffle_items, shuffle_options, status)
         VALUES ($1, NULL, $2, $3, 'full', $4, $5, 'deferred', 'tka_partial', 'on_submit', true, true, true, 'published')
         ON CONFLICT (program_id, code) DO NOTHING
         RETURNING id`,
        [p.id, bpCode, `Try Out Paket ${nn}`, lv.size, lv.minutes]
      );
      if (bp.rows.length === 0) continue; // already exists: leave it alone
      const form = await run(
        client,
        `INSERT INTO tka_tryout_forms (blueprint_id, form_code, form_role, is_frozen, seed)
         VALUES ($1, $2, 'official', true, $3) ON CONFLICT (blueprint_id, form_code) DO NOTHING RETURNING id`,
        [bp.rows[0].id, formCode, p.id * 100 + n]
      );
      const order = shuffle(pkgs[n], rng(p.id * 131 + n));
      const vals = order.map((_, i) => `($1, $${i + 2}, 1, ${i + 1})`);
      await run(
        client,
        `INSERT INTO tka_tryout_form_items (form_id, item_id, item_revision, sort_order)
         VALUES ${vals.join(', ')} ON CONFLICT DO NOTHING`,
        [form.rows[0].id, ...order]
      );
      created++;
    }
    lines.push(`${p.code.padEnd(18)} items=${String(items.length).padStart(4)} size=${lv.size} packages=${k} created=${created} unused=${items.length - k * lv.size}`);
  }

  const after = await countRows(client);
  console.log(lines.join('\n'));
  console.log('\nRow counts (before -> after):');
  for (const t of Object.keys(before)) console.log(`  ${t.padEnd(24)} ${before[t]} -> ${after[t]}`);
  for (const t of ['tka_items', 'tka_programs', 'tka_enrollments', 'tka_sessions', 'tka_responses', 'tka_tryout_schedules']) {
    if (after[t] !== before[t]) throw new Error(`Unexpected change in ${t}`);
  }

  if (args.apply) { await run(client, 'COMMIT'); console.log('\nAPPLIED.'); }
  else { await run(client, 'ROLLBACK'); console.log('\nDRY RUN: rolled back. Re-run with --apply.'); }
} catch (e) {
  try { await run(client, 'ROLLBACK'); } catch { /* ignore */ }
  console.error('FAILED, rolled back:', e);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
