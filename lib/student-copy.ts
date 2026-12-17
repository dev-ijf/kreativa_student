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

  // Start page on phones
  goodMorning: 'Selamat pagi', goodDay: 'Selamat siang', goodAfternoon: 'Selamat sore', goodEvening: 'Selamat malam',
  continueLearning: 'Lanjut belajar', setsDone: (done: number, all: number) => `${done} dari ${all} latihan selesai`,
  latestTryout: 'Try out terakhir', tryoutsTaken: (n: number) => `dari ${n} try out`, topStudents: 'Peringkat teratas',
  mainPage: 'Halaman utama', accountMenu: 'Menu akun',
  comingSoon: 'Segera', more: 'Lainnya', moreModulesSoon: 'Modul lain akan muncul di sini.',

  // Display settings in the avatar menu
  displayMode: 'Mode', lightMode: 'Terang', darkMode: 'Gelap',
  textSize: 'Ukuran huruf', textSizeName: { normal: 'Normal', large: 'Besar', xlarge: 'Sangat besar' },
  language: 'Bahasa',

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

  // Adaptive learning
  adaptiveWhat: 'Apa itu Adaptive Learning?',
  adaptiveIntro: 'Latihan yang menyesuaikan diri dengan kemampuanmu. Semakin banyak jawabanmu yang benar, semakin menantang soalnya. Kalau masih sering salah, soalnya jadi lebih mudah. Soal yang sudah kamu jawab benar tidak akan muncul lagi.',
  chooseToStart: 'Pilih mapel untuk mulai',
  otherSubjects: 'Pilih Mapel Lain', otherSubjectsDesc: 'Mapel dari jenjang lain. Nilai kemampuannya dicatat terpisah dari mapel di jenjangmu.',
  gradeNo: (n: number) => `Kelas ${n}`, stageName: { SD: 'SD', SMP: 'SMP', SMA: 'SMA' } as Record<string, string>,
  questionLang: { ID: 'Soal berbahasa Indonesia', EN: 'Soal berbahasa Inggris' } as Record<string, string>,
  lowerGrade: (n: number) => `Latihan dasar · Kelas ${n}`, higherGrade: (n: number) => `Tantangan · Kelas ${n}`,
  noSubjectsTitle: 'Belum ada latihan', noSubjectsDesc: 'Soal untuk jenjangmu belum tersedia.',
  noClassDesc: 'Kelasmu belum terpasang. Hubungi admin sekolah.',
  overall: 'Nilai keseluruhan', questionsDone: 'Soal dijawab', sessionsDone: 'Sesi latihan', pointsThisWeek: 'Poin 7 hari terakhir', avgPoints: 'Rata-rata poin',
  thinkingSkills: 'Peta kemampuan berpikir', thinkingSkillsDesc: 'Persentase jawaban benar per jenis kemampuan',
  thinkingLevels: ['Mengingat', 'Memahami', 'Menerapkan', 'Menganalisis', 'Menilai', 'Mencipta'],
  abilityIn: (subject: string) => `Kemampuan ${subject}`, practiceSubject: (subject: string) => `Latihan ${subject}`,
  chooseSubject: 'Pilih mapel untuk melihat detailnya',
  recentScores: 'Skor terakhir', firstSession: 'Belum ada sesi. Mulai latihan pertamamu!',
  backToPractice: 'Kembali ke Latihan', soundOn: 'Aktif', soundOff: 'Mati',
  practiceHistoryDesc: 'Semua sesi latihan adaptif yang pernah kamu kerjakan',
  noPracticeSessions: 'Belum ada sesi latihan', noPracticeSessionsDesc: 'Hasil latihanmu akan muncul di sini.',
  noAnswers: 'Jawaban untuk sesi ini tidak tersedia.', points: 'poin', last30days: '30 hari terakhir',
  adaptiveErrors: {
    NO_GRADE: 'Kelasmu belum terpasang. Hubungi admin sekolah.',
    NO_QUESTIONS: 'Belum ada soal untuk kelasmu di mapel ini.',
    ALL_ANSWERED: 'Hebat! Semua soal di mapel ini sudah kamu jawab dengan benar.',
    SESSION_EXPIRED: 'Sesi latihan ini sudah berakhir. Mulai lagi dari halaman Latihan.',
    SESSION_STORE_UNAVAILABLE: 'Latihan belum bisa dimulai. Coba lagi nanti.',
    NETWORK: 'Tidak bisa terhubung. Periksa internetmu, lalu coba lagi.',
  } as Record<string, string>,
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

  goodMorning: 'Good morning', goodDay: 'Good afternoon', goodAfternoon: 'Good afternoon', goodEvening: 'Good evening',
  continueLearning: 'Continue learning', setsDone: (done, all) => `${done} of ${all} practice sets done`,
  latestTryout: 'Latest try out', tryoutsTaken: n => `of ${n} ${n === 1 ? 'try out' : 'try outs'}`, topStudents: 'Top students',
  mainPage: 'Main page', accountMenu: 'Account menu',
  comingSoon: 'Soon', more: 'More', moreModulesSoon: 'More modules will appear here.',

  displayMode: 'Mode', lightMode: 'Light', darkMode: 'Dark',
  textSize: 'Text size', textSizeName: { normal: 'Normal', large: 'Large', xlarge: 'Extra large' },
  language: 'Language',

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

  adaptiveWhat: 'What is Adaptive Learning?',
  adaptiveIntro: 'Practice that adjusts to your ability. The more you answer correctly, the more challenging the questions get. If you keep getting them wrong, they get easier. Questions you have answered correctly will not come back.',
  chooseToStart: 'Choose a subject to start',
  otherSubjects: 'Choose Another Subject', otherSubjectsDesc: 'Subjects from other school levels. Your ability in them is recorded separately.',
  gradeNo: n => `Grade ${n}`, stageName: { SD: 'Primary', SMP: 'Lower Secondary', SMA: 'Upper Secondary' },
  questionLang: { ID: 'Questions in Indonesian', EN: 'Questions in English' },
  lowerGrade: n => `Basics · Grade ${n}`, higherGrade: n => `Challenge · Grade ${n}`,
  noSubjectsTitle: 'No practice yet', noSubjectsDesc: 'There are no questions for your school level yet.',
  noClassDesc: 'You have not been assigned to a class. Contact your school admin.',
  overall: 'Overall score', questionsDone: 'Questions answered', sessionsDone: 'Practice sessions', pointsThisWeek: 'Points, last 7 days', avgPoints: 'Average points',
  thinkingSkills: 'Thinking skills map', thinkingSkillsDesc: 'Share of correct answers per type of skill',
  thinkingLevels: ['Remember', 'Understand', 'Apply', 'Analyse', 'Evaluate', 'Create'],
  abilityIn: subject => `${subject} ability`, practiceSubject: subject => `Practise ${subject}`,
  chooseSubject: 'Choose a subject to see its details',
  recentScores: 'Latest scores', firstSession: 'No sessions yet. Start your first practice!',
  backToPractice: 'Back to Practice', soundOn: 'On', soundOff: 'Off',
  practiceHistoryDesc: 'All the adaptive practice sessions you have taken',
  noPracticeSessions: 'No practice sessions yet', noPracticeSessionsDesc: 'Your practice results will appear here.',
  noAnswers: 'The answers for this session are not available.', points: 'pts', last30days: 'Last 30 days',
  adaptiveErrors: {
    NO_GRADE: 'You have not been assigned to a class. Contact your school admin.',
    NO_QUESTIONS: 'There are no questions for your class in this subject yet.',
    ALL_ANSWERED: 'Great! You have answered every question in this subject correctly.',
    SESSION_EXPIRED: 'This practice session has ended. Start again from the Practice page.',
    SESSION_STORE_UNAVAILABLE: 'Practice cannot start right now. Try again later.',
    NETWORK: 'Could not connect. Check your internet, then try again.',
  },
  dateLocale: 'en-GB',
};

export const STUDENT_COPY = { id, en };

export function useStudentCopy() {
  return STUDENT_COPY[useApp().lang];
}
