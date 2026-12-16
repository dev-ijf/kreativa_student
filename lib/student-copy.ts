'use client';

import { useApp } from '@/lib/theme';

// Copy for the dashboard, TKA Master and error pages. `en` must mirror `id` key for key.
const id = {
  // Shared
  correct: 'Benar', wrong: 'Salah', total: 'Total', back: 'Kembali',
  trueLabel: 'Benar', falseLabel: 'Salah', trueShort: 'B', falseShort: 'S',
  correctCount: 'benar',
  backToMap: 'Kembali ke Peta',
  questionNo: (n: number) => `Soal ${n}`,
  questionCount: (n: number) => `${n} soal`,
  answered: 'dijawab',
  minutesShort: 'mnt',
  weekNo: (n: number) => `Minggu ${n}`,
  correctAnswer: 'Jawaban benar',
  showSolution: 'Lihat pembahasan', hideSolution: 'Sembunyikan pembahasan',
  loading: 'Memuat...',
  tryoutHistory: 'Riwayat',

  // Error page
  errorGeneric: 'Terjadi kesalahan', errorRetry: 'Terjadi kesalahan. Coba lagi.', tryAgain: 'Coba lagi',

  // Dashboard
  student: 'Siswa', you: 'Kamu',
  notEnrolledTitle: 'Belum terdaftar', notEnrolledDesc: 'Hubungi admin untuk mendaftar ke program TKA.',
  programProgress: 'Progres Program', weeks: 'minggu',
  continueToWeek: (n: number, title: string) => `Lanjut ke Minggu ${n}: ${title}`,
  allWeeksDone: 'Semua minggu selesai!',
  mastered: 'dikuasai', skillsMastered: 'Skill dikuasai', avgAccuracy: 'Rata-rata akurasi', streak: 'Streak',
  viewProgramMap: 'Lihat Misi TKA',
  topicMastery: 'Penguasaan Materi', leaderboard: 'Peringkat', noLeaderboard: 'Belum ada data peringkat',
  yourRank: (n: number) => `Kamu di posisi ${n}`, noRankYet: 'Kerjakan latihan untuk masuk peringkat',

  // TKA map
  mapIntro: '16 minggu, 16 level, satu misi: nilai 90%. Kerjakan 10 soal setiap hari, kumpulkan XP, dan taklukkan try out mingguan.',
  weeksDone: (done: number, all: number) => `${done}/${all} selesai`,
  totalXp: 'Total XP', studyStreak: 'Belajar beruntun',
  levelMap: 'Peta level',
  towardTarget: (pct: number) => `Menuju target ${pct}%`,
  pointsToGo: (n: number) => `Kurang ${n}% lagi`,
  noScoreYet: 'Nilaimu muncul setelah try out pertama',
  targetReached: 'Target tercapai!',
  scoreTrend: 'Perkembangan nilai', scoreLine: 'Nilai', trendLine: 'Tren', trendEmpty: 'Grafik muncul setelah 2 try out',
  sets: 'set', days: 'hari',
  diagnosticDesc: 'Ikuti tes awal untuk menemukan area yang perlu diperkuat',

  // Week detail
  weekNotFound: 'Minggu tidak ditemukan.',
  noSchedule: 'Belum ada jadwal.', noLessons: 'Belum ada materi.', noExamples: 'Belum ada contoh soal.',
  noPractice: 'Belum ada set latihan.', noTryouts: 'Belum ada jadwal Try Out minggu ini.',
  examplesIntro: 'Contoh dikerjakan bersama pendamping. Baca soalnya, coba dulu, lalu buka langkahnya.',
  exampleNo: (n: number) => `Contoh ${n}`,
  showSteps: 'Lihat langkah penyelesaian', hideSteps: 'Sembunyikan langkah penyelesaian',
  answer: 'Jawaban',
  dayNo: (n: number) => `Hari ${n}`, attempted: (n: number) => `${n}× dicoba`,
  minutes: 'menit', opens: 'Buka', closes: 'Tutup', score: 'Skor',
  continueOrRetry: 'Lanjutkan / Ulangi', startTryout: 'Mulai Try Out',

  // Diagnostic and practice
  diagnosticDone: 'Diagnostik Selesai!',
  submitFailed: 'Jawaban belum terkirim. Periksa internetmu, lalu tekan kirim lagi. Jawabanmu masih ada di halaman ini.',
  sessionExpired: 'Waktu sesi tes ini sudah habis. Muat ulang halaman untuk mulai lagi.',
  questionOf: (n: number, all: number) => `Soal ${n} dari ${all}`,
  previous: 'Sebelumnya', next: 'Berikutnya',
  finishAndSubmit: 'Selesai & Kirim', allAnsweredSubmit: 'Semua Dijawab — Kirim Sekarang',
  check: 'Periksa', processing: 'Memproses...', finishAndView: 'Selesai & Lihat Hasil',
  answerAllFirst: (done: number, all: number) => `Jawab semua soal dulu (${done}/${all})`,

  // Try out
  questions: 'Soal', saved: 'Tersimpan', saving: 'Menyimpan...',
  submitTitle: 'Kirim Jawaban?',
  submitDesc: (done: number, all: number) => `${done} dari ${all} soal dijawab. Pastikan sudah memeriksa semua jawaban.`,
  submitYes: 'Ya, Kirim',

  // Review and history
  reviewUnavailable: 'Pembahasan belum tersedia.', finalScore: 'Skor Akhir', all: 'Semua',
  shouldBe: 'harusnya', yourAnswer: 'Jawabanmu', stepNo: (n: number) => `Langkah ${n}`,
  historyDesc: 'Semua sesi tryout yang pernah kamu kerjakan',
  totalSessions: 'Total Sesi', finished: 'Selesai', unfinished: 'Belum Selesai', average: 'Rata-rata',
  noSessions: 'Belum ada sesi tryout', noSessionsDesc: 'Kerjakan tryout dari peta TKA untuk mulai.',
  viewReview: 'Lihat Pembahasan', resume: 'Lanjutkan', official: 'Resmi',
  dateLocale: 'id-ID',
};

const en: typeof id = {
  correct: 'Correct', wrong: 'Incorrect', total: 'Total', back: 'Back',
  trueLabel: 'True', falseLabel: 'False', trueShort: 'T', falseShort: 'F',
  correctCount: 'correct',
  backToMap: 'Back to Map',
  questionNo: n => `Question ${n}`,
  questionCount: n => `${n} ${n === 1 ? 'question' : 'questions'}`,
  answered: 'answered',
  minutesShort: 'min',
  weekNo: n => `Week ${n}`,
  correctAnswer: 'Correct answer',
  showSolution: 'Show solution', hideSolution: 'Hide solution',
  loading: 'Loading...',
  tryoutHistory: 'History',

  errorGeneric: 'Something went wrong', errorRetry: 'Something went wrong. Please try again.', tryAgain: 'Try again',

  student: 'Student', you: 'You',
  notEnrolledTitle: 'Not enrolled yet', notEnrolledDesc: 'Contact your admin to enroll in the TKA program.',
  programProgress: 'Program Progress', weeks: 'weeks',
  continueToWeek: (n, title) => `Continue to Week ${n}: ${title}`,
  allWeeksDone: 'All weeks completed!',
  mastered: 'mastered', skillsMastered: 'Skills mastered', avgAccuracy: 'Average accuracy', streak: 'Streak',
  viewProgramMap: 'View Program Map',
  topicMastery: 'Topic Mastery', leaderboard: 'Leaderboard', noLeaderboard: 'No leaderboard data yet',
  yourRank: n => `You are in position ${n}`, noRankYet: 'Do a practice set to join the leaderboard',

  mapIntro: '16 weeks, 16 levels, one mission: score 90%. Solve 10 questions a day, collect XP, and conquer the weekly try outs.',
  weeksDone: (done, all) => `${done}/${all} done`,
  totalXp: 'Total XP', studyStreak: 'Study streak',
  levelMap: 'Level map',
  towardTarget: pct => `Toward the ${pct}% target`,
  pointsToGo: n => `${n}% to go`,
  noScoreYet: 'Your score appears after your first try out',
  targetReached: 'Target reached!',
  scoreTrend: 'Score progress', scoreLine: 'Score', trendLine: 'Trend', trendEmpty: 'The chart appears after 2 try outs',
  sets: 'sets', days: 'days',
  diagnosticDesc: 'Take an initial test to find the areas you need to strengthen',

  weekNotFound: 'Week not found.',
  noSchedule: 'No schedule yet.', noLessons: 'No materials yet.', noExamples: 'No worked examples yet.',
  noPractice: 'No practice sets yet.', noTryouts: 'No try out scheduled this week.',
  examplesIntro: 'Examples to work through with your mentor. Read the question, try it first, then open the steps.',
  exampleNo: n => `Example ${n}`,
  showSteps: 'Show solution steps', hideSteps: 'Hide solution steps',
  answer: 'Answer',
  dayNo: n => `Day ${n}`, attempted: n => `attempted ${n}×`,
  minutes: 'minutes', opens: 'Opens', closes: 'Closes', score: 'Score',
  continueOrRetry: 'Continue / Retry', startTryout: 'Start Try Out',

  diagnosticDone: 'Diagnostic Completed!',
  submitFailed: 'Your answers were not sent. Check your internet, then submit again. Your answers are still on this page.',
  sessionExpired: 'This test session has expired. Reload the page to start again.',
  questionOf: (n, all) => `Question ${n} of ${all}`,
  previous: 'Previous', next: 'Next',
  finishAndSubmit: 'Finish & Submit', allAnsweredSubmit: 'All Answered — Submit Now',
  check: 'Check', processing: 'Processing...', finishAndView: 'Finish & View Results',
  answerAllFirst: (done, all) => `Answer all questions first (${done}/${all})`,

  questions: 'Questions', saved: 'Saved', saving: 'Saving...',
  submitTitle: 'Submit your answers?',
  submitDesc: (done, all) => `${done} of ${all} questions answered. Make sure you have checked all your answers.`,
  submitYes: 'Yes, Submit',

  reviewUnavailable: 'The review is not available yet.', finalScore: 'Final Score', all: 'All',
  shouldBe: 'should be', yourAnswer: 'Your answer', stepNo: n => `Step ${n}`,
  historyDesc: 'All the try out sessions you have taken',
  totalSessions: 'Total Sessions', finished: 'Completed', unfinished: 'Unfinished', average: 'Average',
  noSessions: 'No try out sessions yet', noSessionsDesc: 'Start a try out from the TKA map.',
  viewReview: 'View Review', resume: 'Continue', official: 'Official',
  dateLocale: 'en-GB',
};

export const STUDENT_COPY = { id, en };

export function useStudentCopy() {
  return STUDENT_COPY[useApp().lang];
}
