'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LANG_COOKIE } from '@/lib/lang-cookie';
import { tintHex, hexToRgba as rgba, darkenHex, isLightColor } from '@/lib/color-utils';

const LANGS = {
  id: {
    dashboard: 'Dashboard', practice: 'Latihan', leaderboard: 'Peringkat',
    history: 'Riwayat', profile: 'Profil',
    welcome: 'Selamat datang,', continueLearning: 'Lanjutkan perjalanan belajarmu.',
    avgScore: 'Rata-rata', totalTests: 'Total Tes', streak: 'Streak',
    questionsAnswered: 'Soal dijawab', thisWeek: 'Minggu ini',
    skillMap: 'Skill Map', bloomsTitle: 'Taksonomi Bloom',
    masteryPerSubject: 'Penguasaan per Mapel', irtAbility: 'Kemampuan IRT',
    weeklyActivity: 'Aktivitas Minggu Ini', answeredFrom: 'dari',
    activeDays: 'hari aktif', totalQs: 'Total soal', bestDay: 'Hari terbaik',
    masteryTrend: 'Tren Penguasaan', last5weeks: '5 minggu terakhir',
    recentSessions: 'Sesi Terakhir', viewAll: 'Lihat semua',
    startPractice: 'Mulai Latihan', top3: '🏆 Top 3', allSubjects: 'Semua mapel',
    startBtn: 'Mulai', continueBtn: 'Lanjutkan', notStarted: 'Belum mulai',
    masteryLabel: 'Penguasaan', irtLabel: 'IRT θ =',
    allTime: 'Semua waktu', weekly: 'Minggu ini', monthly: 'Bulan ini',
    searchPlaceholder: 'Cari nama...', myPosition: 'Posisi kamu', youBadge: 'Kamu',
    allSubjectsTab: 'Semua',
    testHistory: 'Riwayat Tes', testHistoryDesc: 'Semua sesi tes, lengkap review soal.',
    score: 'Skor', correct: 'Benar', mastery: 'Penguasaan',
    explanation: 'Penjelasan', yourAnswer: 'Jawabanmu', correctAnswer: 'Jawaban benar',
    sessionDone: 'Sesi Selesai!', sessionDoneDesc: 'Selesai sesi',
    maxStreak: 'Streak Tertinggi', playAgain: 'Main Lagi', toDashboard: 'Ke Dashboard',
    startNow: 'Mulai Sekarang ▶', backBtn: '← Kembali',
    sound: 'Suara', questionsPerSession: 'soal per sesi',
    secsLeft: 'detik tersisa', submitAnswer: 'Kirim', nextQuestion: 'Soal berikutnya →',
    correct_fb: 'Benar!', wrong_fb: 'Kurang tepat',
    streakLbl: 'Streak:', canRepeat: 'Soal ini bisa muncul lagi',
    hintsHide: 'Sembunyikan petunjuk ▲', hintsShow: 'Lihat petunjuk ▼',
    overallLbl: 'OVERALL', ovrLbl: 'OVR',
    skillOverview: 'Gambaran Skill', totalQAnswered: 'Soal Dijawab',
    gradeBand: 'Kelas', nis: 'NIS',
    tka: 'TKA Master', tkaMap: 'Misi TKA', tkaWeek: 'Minggu', tkaGoals: 'Tujuan',
    tkaLesson: 'Materi', tkaExample: 'Contoh Soal', tkaPractice: 'Latihan Harian',
    tkaTryout: 'Try Out', tkaXP: 'XP', tkaRankLabel: 'Peringkat',
    tkaStreak: 'Hari berturut-turut', tkaStars: 'Bintang',
    tkaDiagnostic: 'Tes Diagnostik', tkaStartDiagnostic: 'Mulai Diagnostik',
    tkaNotEnrolled: 'Kamu belum terdaftar di program TKA.',
    tkaWeekProgress: 'Progres Minggu', tkaCompleted: 'Selesai',
    tkaInProgress: 'Sedang Berjalan', tkaNotStarted: 'Belum Dimulai',
    tkaSubmit: 'Kirim Jawaban', tkaAutoSaved: 'Tersimpan ✓',
    tkaCorrect: 'Benar!', tkaWrong: 'Kurang tepat',
    tkaReviewTitle: 'Pembahasan', tkaStartSet: 'Mulai', tkaRetrySet: 'Ulangi',
    tkaViewReview: 'Lihat Pembahasan', tkaTryoutOpen: 'Buka', tkaTryoutUpcoming: 'Belum Dibuka',
    tkaTryoutClosed: 'Sudah Tutup', tkaTimeLeft: 'Sisa Waktu',
    tkaXpEarned: 'XP Diperoleh', tkaSessionDone: 'Sesi Selesai!',
    tkaWeakSkills: 'Skill yang perlu dilatih', tkaSchedule: 'Jadwal',
    moduleLabel: 'Modul', switchModule: 'Ganti Modul', moduleGeneral: 'Umum',
    collapseMenu: 'Ciutkan menu', expandMenu: 'Perluas menu',
    searchMenu: 'Cari menu', menuNotFound: 'Menu tidak ditemukan', closeSearch: 'Tutup pencarian',
    searchHintMove: 'pilih', searchHintOpen: 'buka', searchHintClose: 'tutup',
    logout: 'Keluar',
    logoutConfirmTitle: 'Keluar dari akun?',
    logoutConfirmDesc: 'Kamu akan keluar dari sesi ini. Lanjutkan?',
    cancel: 'Batal',
    confirmLogout: 'Ya, Keluar',
    loading: 'Memuat...', loadingDashboard: 'Memuat dashboard…', loadingQuestion: 'Memuat soal...',
    last7days: '7 hari terakhir', totalScore: 'Total Skor', bestScore: 'Skor Terbaik',
    activeDaysLabel: 'Hari Aktif', noDataYet: 'Belum ada data.', noSessionHistory: 'Belum ada riwayat sesi.',
    nextLevel: '→ level selanjutnya', before: 'Sebelum', after: 'Sesudah', combo: 'kombo',
    trueLabel: '✓ BENAR', falseLabel: '✗ SALAH', typePlaceholder: 'Ketik jawabanmu...',
    similarQuestion: 'Coba soal serupa', similarTag: 'Soal serupa',
    understanding: 'Pemahaman', mastered: 'Dikuasai', needsPractice: 'Perlu latihan',
    pts: 'poin', diffLabel: 'Tingkat kesulitan', rankLabel: 'Peringkat',
    signInGoogle: 'Masuk dengan Google', adaptivePlatform: 'Platform Pembelajaran Adaptif',
    irtAdaptive: 'IRT Adaptif', noRepeat: 'Tanpa pengulangan', speedScoring: 'Skor cepat',
    loginDesc: 'Gunakan akun Google yang terdaftar di sekolahmu.',
    loginNotRegistered: 'Belum terdaftar? Hubungi admin sekolah.',
    levelFoundational: 'Foundational', levelBasic: 'Basic',
    levelIntermediate: 'Menengah', levelAdvanced: 'Mahir', levelExpert: 'Expert',
    dayMon: 'Sen', dayTue: 'Sel', dayWed: 'Rab', dayThu: 'Kam',
    dayFri: 'Jum', daySat: 'Sab', daySun: 'Min',
  },
  en: {
    dashboard: 'Dashboard', practice: 'Practice', leaderboard: 'Leaderboard',
    history: 'History', profile: 'Profile',
    welcome: 'Welcome,', continueLearning: 'Continue your learning journey.',
    avgScore: 'Avg Score', totalTests: 'Total Tests', streak: 'Streak',
    questionsAnswered: 'Questions answered', thisWeek: 'This week',
    skillMap: 'Skill Map', bloomsTitle: "Bloom's Taxonomy",
    masteryPerSubject: 'Mastery per Subject', irtAbility: 'IRT Ability',
    weeklyActivity: 'Weekly Activity', answeredFrom: 'from',
    activeDays: 'active days', totalQs: 'Total questions', bestDay: 'Best day',
    masteryTrend: 'Mastery Trend', last5weeks: 'Last 5 weeks',
    recentSessions: 'Recent Sessions', viewAll: 'View all',
    startPractice: 'Start Practice', top3: '🏆 Top 3', allSubjects: 'All subjects',
    startBtn: 'Start', continueBtn: 'Continue', notStarted: 'Not started',
    masteryLabel: 'Mastery', irtLabel: 'IRT θ =',
    allTime: 'All time', weekly: 'This week', monthly: 'This month',
    searchPlaceholder: 'Search name...', myPosition: 'Your position', youBadge: 'You',
    allSubjectsTab: 'All',
    testHistory: 'Test History', testHistoryDesc: 'All sessions with full review.',
    score: 'Score', correct: 'Correct', mastery: 'Mastery',
    explanation: 'Explanation', yourAnswer: 'Your answer', correctAnswer: 'Correct answer',
    sessionDone: 'Session Done!', sessionDoneDesc: 'Completed session',
    maxStreak: 'Max Streak', playAgain: 'Play Again', toDashboard: 'To Dashboard',
    startNow: 'Start Now ▶', backBtn: '← Back',
    sound: 'Sound', questionsPerSession: 'questions/session',
    secsLeft: 'seconds left', submitAnswer: 'Submit', nextQuestion: 'Next →',
    correct_fb: 'Correct!', wrong_fb: 'Incorrect',
    streakLbl: 'Streak:', canRepeat: 'This question may appear again',
    hintsHide: 'Hide hints ▲', hintsShow: 'Show hints ▼',
    overallLbl: 'OVERALL', ovrLbl: 'OVR',
    skillOverview: 'Skill Overview', totalQAnswered: 'Questions Answered',
    gradeBand: 'Grade', nis: 'NIS',
    tka: 'TKA Master', tkaMap: 'Misi TKA', tkaWeek: 'Week', tkaGoals: 'Goals',
    tkaLesson: 'Material', tkaExample: 'Worked Example', tkaPractice: 'Daily Practice',
    tkaTryout: 'Try Out', tkaXP: 'XP', tkaRankLabel: 'Rank',
    tkaStreak: 'Day streak', tkaStars: 'Stars',
    tkaDiagnostic: 'Diagnostic Test', tkaStartDiagnostic: 'Start Diagnostic',
    tkaNotEnrolled: 'You are not enrolled in a TKA program.',
    tkaWeekProgress: 'Week Progress', tkaCompleted: 'Completed',
    tkaInProgress: 'In Progress', tkaNotStarted: 'Not Started',
    tkaSubmit: 'Submit Answer', tkaAutoSaved: 'Saved ✓',
    tkaCorrect: 'Correct!', tkaWrong: 'Incorrect',
    tkaReviewTitle: 'Review', tkaStartSet: 'Start', tkaRetrySet: 'Retry',
    tkaViewReview: 'View Review', tkaTryoutOpen: 'Open', tkaTryoutUpcoming: 'Upcoming',
    tkaTryoutClosed: 'Closed', tkaTimeLeft: 'Time Left',
    tkaXpEarned: 'XP Earned', tkaSessionDone: 'Session Complete!',
    tkaWeakSkills: 'Skills to improve', tkaSchedule: 'Schedule',
    moduleLabel: 'Module', switchModule: 'Switch Module', moduleGeneral: 'General',
    collapseMenu: 'Collapse menu', expandMenu: 'Expand menu',
    searchMenu: 'Search menu', menuNotFound: 'No menu found', closeSearch: 'Close search',
    searchHintMove: 'select', searchHintOpen: 'open', searchHintClose: 'close',
    logout: 'Logout',
    logoutConfirmTitle: 'Log out?',
    logoutConfirmDesc: 'You will be signed out of this session. Continue?',
    cancel: 'Cancel',
    confirmLogout: 'Yes, Log out',
    loading: 'Loading...', loadingDashboard: 'Loading dashboard…', loadingQuestion: 'Loading question...',
    last7days: 'Last 7 days', totalScore: 'Total Score', bestScore: 'Best Score',
    activeDaysLabel: 'Active Days', noDataYet: 'No data yet.', noSessionHistory: 'No session history yet.',
    nextLevel: '→ next level', before: 'Before', after: 'After', combo: 'combo',
    trueLabel: '✓ TRUE', falseLabel: '✗ FALSE', typePlaceholder: 'Type your answer...',
    similarQuestion: 'Try a similar question', similarTag: 'Similar question',
    understanding: 'Understanding', mastered: 'Mastered', needsPractice: 'Needs practice',
    pts: 'pts', diffLabel: 'Difficulty', rankLabel: 'Rank',
    signInGoogle: 'Sign in with Google', adaptivePlatform: 'Adaptive Learning Platform',
    irtAdaptive: 'IRT Adaptive', noRepeat: 'No-repeat', speedScoring: 'Speed scoring',
    loginDesc: 'Use your school-registered Google account.',
    loginNotRegistered: 'Not registered? Contact your school admin.',
    levelFoundational: 'Foundational', levelBasic: 'Basic',
    levelIntermediate: 'Intermediate', levelAdvanced: 'Advanced', levelExpert: 'Expert',
    dayMon: 'Mon', dayTue: 'Tue', dayWed: 'Wed', dayThu: 'Thu',
    dayFri: 'Fri', daySat: 'Sat', daySun: 'Sun',
  },
} as const;

export type LangType = 'id' | 'en';
export type Dictionary = { readonly [K in keyof (typeof LANGS)['en']]: string };

export type FontScale = 'normal' | 'large' | 'xlarge';

const FONT_SCALE_FACTOR: Record<FontScale, number> = {
  normal: 1,
  large: 1.15,
  xlarge: 1.3,
};

export function fz(base: number, scale: FontScale): number {
  return Math.round(base * FONT_SCALE_FACTOR[scale]);
}

export interface ColorTokens {
  brand: string;
  brandLight: string;
  green: string;
  greenLight: string;
  red: string;
  redLight: string;
  amber: string;
  amberLight: string;
  gold: string;
  silver: string;
  bronze: string;
  text: string;
  textSub: string;
  textMuted: string;
  border: string;
  borderMid: string;
  bg: string;
  surface: string;
  surface2: string;
}

const DEFAULT_BRAND = '#4B3FD8';

export function makeC(dark: boolean, primaryColor?: string, secondaryColor?: string): ColorTokens {
  const pc = primaryColor || DEFAULT_BRAND;
  // When the portal primary is a light colour (e.g. #ffffff), use the secondary
  // colour (or the app default) as the interactive brand token so buttons, active
  // states and brand-tinted surfaces stay visible against white backgrounds.
  const effectiveBrand = isLightColor(pc) ? (secondaryColor || DEFAULT_BRAND) : pc;
  const brandColor = dark ? tintHex(effectiveBrand, 0.3) : effectiveBrand;
  const brandLightColor = dark ? rgba(effectiveBrand, 0.2) : tintHex(effectiveBrand, 0.92);

  return dark
    ? {
        brand: brandColor,
        brandLight: brandLightColor,
        green: '#34D399',
        greenLight: 'rgba(52,211,153,.15)',
        red: '#F87171',
        redLight: 'rgba(248,113,113,.15)',
        amber: '#FBBF24',
        amberLight: 'rgba(251,191,36,.15)',
        gold: '#F59E0B',
        silver: '#94A3B8',
        bronze: '#CD7C3A',
        text: '#F1F5F9',
        textSub: '#94A3B8',
        textMuted: '#64748B',
        border: 'rgba(255,255,255,.08)',
        borderMid: 'rgba(255,255,255,.16)',
        bg: darkenHex(pc, 0.12),
        surface: darkenHex(pc, 0.2),
        surface2: darkenHex(pc, 0.28),
      }
    : {
        brand: brandColor,
        brandLight: brandLightColor,
        green: '#0D9B6C',
        greenLight: '#E1F5EE',
        red: '#DC3545',
        redLight: '#FDECEA',
        amber: '#D97706',
        amberLight: '#FEF3C7',
        gold: '#F59E0B',
        silver: '#94A3B8',
        bronze: '#CD7C3A',
        text: '#1E1B2E',
        textSub: '#5A5478',
        textMuted: '#9B97B4',
        // Always use neutral grays for light-mode borders so they stay visible
        // regardless of the portal primary colour (which can be #ffffff).
        border: 'rgba(0,0,0,0.10)',
        borderMid: 'rgba(0,0,0,0.18)',
        bg: '#F8FAFC',
        surface: '#FFFFFF',
        surface2: '#F1F5F9',
      };
}

interface ThemeContextValue {
  dark: boolean;
  /** True once the user has picked a mode themselves; until then `dark` is only the app default. */
  darkChosen: boolean;
  setDark: React.Dispatch<React.SetStateAction<boolean>>;
  lang: LangType;
  setLang: React.Dispatch<React.SetStateAction<LangType>>;
  fontScale: FontScale;
  setFontScale: React.Dispatch<React.SetStateAction<FontScale>>;
  fs: (base: number) => number;
  t: Dictionary;
  C: ColorTokens;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function useApp(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useApp must be used within ThemeProvider');
  return ctx;
}

const STORAGE_KEY_DARK = 'kreativa.dark';

function rememberLangChoice(lang: LangType) {
  document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
}

const STORAGE_KEY_DARK_CHOSEN = 'kreativa.dark.chosen';
const LEGACY_KEY_LANG = 'kreativa.lang';
const STORAGE_KEY_FONT = 'kreativa.fontScale';

const FONT_SCALE_CYCLE: FontScale[] = ['normal', 'large', 'xlarge'];

export function cycleFontScale(current: FontScale): FontScale {
  const idx = FONT_SCALE_CYCLE.indexOf(current);
  return FONT_SCALE_CYCLE[(idx + 1) % FONT_SCALE_CYCLE.length];
}

export const FONT_SCALE_LABEL: Record<FontScale, string> = {
  normal: 'A',
  large: 'A+',
  xlarge: 'A++',
};

export function ThemeProvider({ children, initialLang, primaryColor, secondaryColor }: { children: React.ReactNode; initialLang: LangType; primaryColor?: string; secondaryColor?: string }) {
  const [dark, setDarkState] = useState(true);
  const [darkChosen, setDarkChosen] = useState(false);
  const [lang, setLangState] = useState<LangType>(initialLang);
  const [fontScale, setFontScale] = useState<FontScale>('normal');

  useEffect(() => {
    try {
      const d = localStorage.getItem(STORAGE_KEY_DARK);
      if (d === '0') setDarkState(false);
      else if (d === '1') setDarkState(true);
      if (localStorage.getItem(STORAGE_KEY_DARK_CHOSEN) === '1') setDarkChosen(true);
      // Older versions saved the language here, including the 'id' default, so only 'en' proves a choice.
      if (!document.cookie.includes(`${LANG_COOKIE}=`) && localStorage.getItem(LEGACY_KEY_LANG) === 'en') {
        setLangState('en');
        rememberLangChoice('en');
      }
      localStorage.removeItem(LEGACY_KEY_LANG);
      const f = localStorage.getItem(STORAGE_KEY_FONT);
      if (f === 'normal' || f === 'large' || f === 'xlarge') setFontScale(f);
    } catch {
      // ignore (SSR/private mode)
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (dark) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [dark]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_FONT, fontScale);
    } catch {
      // ignore
    }
  }, [fontScale]);

  // Every toggle in the app goes through here, so a deliberate choice is told apart from the default
  const setDark = useCallback<React.Dispatch<React.SetStateAction<boolean>>>(value => {
    setDarkChosen(true);
    // Saved here, not in an effect: an effect would write the default over the saved choice on load
    setDarkState(previous => {
      const next = typeof value === 'function' ? value(previous) : value;
      try {
        localStorage.setItem(STORAGE_KEY_DARK, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Every language switch goes through here, so a deliberate choice is told apart from the default
  const setLang = useCallback<React.Dispatch<React.SetStateAction<LangType>>>(value => {
    setLangState(previous => {
      const next = typeof value === 'function' ? value(previous) : value;
      rememberLangChoice(next);
      return next;
    });
  }, []);

  // The login page stays light until the user picks dark themselves (html.dark.dark-chosen)
  useEffect(() => {
    document.documentElement.classList.toggle('dark-chosen', darkChosen);
    if (!darkChosen) return;
    try {
      localStorage.setItem(STORAGE_KEY_DARK_CHOSEN, '1');
    } catch {
      // ignore
    }
  }, [darkChosen]);

  const fs = useCallback((base: number) => fz(base, fontScale), [fontScale]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      dark,
      darkChosen,
      setDark,
      lang,
      setLang,
      fontScale,
      setFontScale,
      fs,
      t: LANGS[lang],
      C: makeC(dark, primaryColor, secondaryColor),
    }),
    [dark, darkChosen, setDark, lang, setLang, fontScale, fs, primaryColor, secondaryColor]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
