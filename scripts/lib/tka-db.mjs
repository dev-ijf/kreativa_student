// Shared helper for the TKA seed scripts.
// SAFETY: every SQL statement goes through run(); statements that could remove or
// rewrite existing data are rejected before they reach the database.
import { Pool, neonConfig } from '@neondatabase/serverless';

neonConfig.webSocketConstructor = globalThis.WebSocket;

const FORBIDDEN = /\b(delete|truncate|drop|alter|update|grant|revoke|setval|restart|cascade|create\s+table)\b/i;

export function connect() {
  const url = process.env.TKA_IMPORT_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set (use node --env-file=.env.local)');
  return new Pool({ connectionString: url });
}

/** Runs one parameterised statement; refuses anything but SELECT / INSERT (+ BEGIN/COMMIT/ROLLBACK). */
export async function run(client, text, params = []) {
  const head = text.trim().split(/\s+/)[0].toUpperCase();
  if (!['SELECT', 'INSERT', 'WITH', 'BEGIN', 'COMMIT', 'ROLLBACK'].includes(head)) {
    throw new Error(`Seed guard: statement type ${head} is not allowed`);
  }
  if (FORBIDDEN.test(text)) throw new Error(`Seed guard: forbidden keyword in SQL: ${text.slice(0, 120)}`);
  if (head === 'INSERT' && !/on\s+conflict\s+(\([^)]*\)\s+)?do\s+nothing/i.test(text)) {
    throw new Error(`Seed guard: INSERT must use ON CONFLICT DO NOTHING: ${text.slice(0, 120)}`);
  }
  return client.query(text, params);
}

export function parseArgs(argv) {
  const args = { apply: false, src: `${process.env.HOME}/Downloads/tka-master-soal` };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--apply') args.apply = true;
    else if (argv[i] === '--src') args.src = argv[++i];
  }
  return args;
}

export const TABLES = [
  'tka_subjects', 'tka_programs', 'tka_skill_groups', 'tka_skills', 'tka_items',
  'tka_tryout_blueprints', 'tka_tryout_forms', 'tka_tryout_form_items',
  'tka_enrollments', 'tka_sessions', 'tka_responses', 'tka_tryout_schedules',
];

export async function countRows(client) {
  const out = {};
  for (const t of TABLES) {
    const r = await run(client, `SELECT count(*)::int AS n FROM ${t}`);
    out[t] = r.rows[0].n;
  }
  return out;
}

export const LEVELS = { sd: { code: 'SD', size: 30, minutes: 75 }, smp: { code: 'SMP', size: 40, minutes: 90 }, sma: { code: 'SMA', size: 45, minutes: 90 } };

// slug -> [subject code, Indonesian name, English name, family]
export const SUBJECTS = {
  'matematika': ['MAT', 'Matematika', 'Mathematics', 'matematika'],
  'bahasa-indonesia': ['BIN', 'Bahasa Indonesia', 'Indonesian Language', 'bahasa'],
  'bahasa-inggris': ['BIG', 'Bahasa Inggris', 'English', 'bahasa'],
  'matematika-tingkat-lanjut': ['MATL', 'Matematika Tingkat Lanjut', 'Advanced Mathematics', 'matematika'],
  'bahasa-indonesia-tingkat-lanjut': ['BINL', 'Bahasa Indonesia Tingkat Lanjut', 'Advanced Indonesian', 'bahasa'],
  'bahasa-inggris-tingkat-lanjut': ['BIGL', 'Bahasa Inggris Tingkat Lanjut', 'Advanced English', 'bahasa'],
  'fisika': ['FIS', 'Fisika', 'Physics', 'ipa'],
  'kimia': ['KIM', 'Kimia', 'Chemistry', 'ipa'],
  'biologi': ['BIO', 'Biologi', 'Biology', 'ipa'],
  'ekonomi': ['EKO', 'Ekonomi', 'Economics', 'ips'],
  'geografi': ['GEO', 'Geografi', 'Geography', 'ips'],
  'sejarah': ['SEJ', 'Sejarah', 'History', 'ips'],
  'sosiologi': ['SOS', 'Sosiologi', 'Sociology', 'ips'],
  'antropologi': ['ANT', 'Antropologi', 'Anthropology', 'ips'],
  'ppkn': ['PKN', 'PPKn', 'Civics', 'ips'],
  'bahasa-arab': ['ARB', 'Bahasa Arab', 'Arabic', 'bahasa'],
  'bahasa-jepang': ['JPN', 'Bahasa Jepang', 'Japanese', 'bahasa'],
  'bahasa-jerman': ['JRM', 'Bahasa Jerman', 'German', 'bahasa'],
  'bahasa-korea': ['KOR', 'Bahasa Korea', 'Korean', 'bahasa'],
  'bahasa-mandarin': ['MDR', 'Bahasa Mandarin', 'Mandarin', 'bahasa'],
  'bahasa-prancis': ['PRC', 'Bahasa Prancis', 'French', 'bahasa'],
};

export function programCode(level, slug) {
  return `BANK_${LEVELS[level].code}_${SUBJECTS[slug][0]}`;
}
