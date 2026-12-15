export interface SubjectMeta {
  icon: string;
  color: string;
  bg: string;
  bgDark: string;
}

const MATH: SubjectMeta = { icon: '∑', color: '#4B3FD8', bg: '#EEF0FF', bgDark: 'rgba(108,99,255,.18)' };
const SCIENCE: SubjectMeta = { icon: '⚛', color: '#0D9B6C', bg: '#E1F5EE', bgDark: 'rgba(52,211,153,.15)' };
const ENGLISH: SubjectMeta = { icon: 'A', color: '#1D6FAA', bg: '#E8F2FA', bgDark: 'rgba(93,173,226,.18)' };
const READING: SubjectMeta = { icon: '📖', color: '#1D6FAA', bg: '#E8F2FA', bgDark: 'rgba(93,173,226,.18)' };
const SPEAKING: SubjectMeta = { icon: '💬', color: '#0E7490', bg: '#E0F7FA', bgDark: 'rgba(34,211,238,.15)' };
const ART: SubjectMeta = { icon: '🎨', color: '#C05621', bg: '#FDEBD0', bgDark: 'rgba(251,146,60,.15)' };
const HISTORY: SubjectMeta = { icon: '🏛', color: '#7B3F9E', bg: '#F3E8FF', bgDark: 'rgba(167,139,250,.15)' };
const PE: SubjectMeta = { icon: '🏃', color: '#B45309', bg: '#FEF3C7', bgDark: 'rgba(251,191,36,.15)' };
const CIVICS: SubjectMeta = { icon: '⚖', color: '#1E40AF', bg: '#DBEAFE', bgDark: 'rgba(96,165,250,.15)' };
const SUNDA: SubjectMeta = { icon: '🌿', color: '#047857', bg: '#D1FAE5', bgDark: 'rgba(52,211,153,.15)' };
const INDONESIAN: SubjectMeta = { icon: '✎', color: '#9F1239', bg: '#FFE4E6', bgDark: 'rgba(251,113,133,.15)' };
const ICT: SubjectMeta = { icon: '💻', color: '#4338CA', bg: '#E0E7FF', bgDark: 'rgba(129,140,248,.18)' };

export const SUBJECT_META: Record<string, SubjectMeta> = {
  Math: MATH,
  Matematika: MATH,
  Science: SCIENCE,
  IPA: SCIENCE,
  English: ENGLISH,
  'Bahasa Inggris': ENGLISH,
  Art: ART,
  Seni: ART,
  History: HISTORY,
  Sejarah: HISTORY,
};

const MATCHERS: { test: RegExp; meta: SubjectMeta }[] = [
  { test: /reading/i, meta: READING },
  { test: /speaking/i, meta: SPEAKING },
  { test: /matematika|\bmath\b/i, meta: MATH },
  { test: /pengetahuan alam|\bipa\b|\bscience\b/i, meta: SCIENCE },
  { test: /bahasa inggris|\benglish\b/i, meta: ENGLISH },
  { test: /seni|art\b/i, meta: ART },
  { test: /sejarah|\bhistory\b/i, meta: HISTORY },
  { test: /jasmani|olahraga|\bpjok\b|kesehatan/i, meta: PE },
  { test: /\bppkn\b|kewarganegaraan|pancasila/i, meta: CIVICS },
  { test: /sunda/i, meta: SUNDA },
  { test: /bahasa indonesia/i, meta: INDONESIAN },
  { test: /informatika|\btik\b|komputer/i, meta: ICT },
];

export const FALLBACK_META: SubjectMeta = {
  icon: '◆',
  color: '#4B3FD8',
  bg: '#EEF0FF',
  bgDark: 'rgba(108,99,255,.18)',
};

export function getSubjectMeta(name: string | undefined | null): SubjectMeta {
  if (!name) return FALLBACK_META;
  if (SUBJECT_META[name]) return SUBJECT_META[name];
  const trimmed = name.trim();
  if (SUBJECT_META[trimmed]) return SUBJECT_META[trimmed];
  const lower = trimmed.toLowerCase();
  for (const key of Object.keys(SUBJECT_META)) {
    if (key.toLowerCase() === lower) return SUBJECT_META[key];
  }
  for (const m of MATCHERS) {
    if (m.test.test(trimmed)) return m.meta;
  }
  return FALLBACK_META;
}

export function getSubjectBg(meta: SubjectMeta, dark: boolean): string {
  return dark ? meta.bgDark : meta.bg;
}

export function localizedSubjectName(
  item: { nameEn?: string; nameId?: string; name?: string; subjectName?: string },
  lang: string
): string {
  if (lang === 'en') return item.nameEn || item.name || item.subjectName || '';
  return item.nameId || item.name || item.subjectName || '';
}
