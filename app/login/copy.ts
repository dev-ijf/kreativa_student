// Login copy per school. Both languages must stay translations of each other:
// Kreativa is shown in English, Talenta in Indonesian.
export type LoginLocale = 'en' | 'id';

export interface LoginCopy {
  title: string;
  subtitle: string;
  google: string;
  googleHint: string;
  useCredentials: string;
  back: string;
  language: string;
  darkMode: string;
  lightMode: string;
  password: string;
  submit: string;
  submitting: string;
  invalidEmail: string;
  errors: {
    credentials: string;
    tooManyAttempts: string;
    accountNotLinked: string;
    default: string;
  };
}

export const LOGIN_COPY: Record<LoginLocale, LoginCopy> = {
  en: {
    title: 'Welcome to the Student Portal',
    subtitle: 'Access lessons, adaptive learning, LMS, and TKA Master.',
    google: 'Sign in with Google SSO',
    googleHint: 'Sign in automatically with a student or parent account',
    useCredentials: 'Sign in with username & password',
    back: 'Back',
    language: 'Ganti ke Bahasa Indonesia',
    darkMode: 'Switch to dark mode',
    lightMode: 'Switch to light mode',
    password: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in...',
    invalidEmail: 'Invalid email format.',
    errors: {
      credentials: 'Incorrect email or password.',
      tooManyAttempts: 'Too many attempts. Try again in 15 minutes.',
      accountNotLinked: 'This account is registered with a different sign-in method.',
      default: 'Sign in failed. Please try again.',
    },
  },
  id: {
    title: 'Selamat Datang di Portal Siswa',
    subtitle: 'Akses pelajaran, adaptive learning, LMS, dan TKA Master.',
    google: 'Masuk dengan SSO Google',
    googleHint: 'Masuk otomatis dengan akun siswa atau orang tua',
    useCredentials: 'Masuk dengan username & password',
    back: 'Kembali',
    language: 'Switch to English',
    darkMode: 'Ganti ke mode gelap',
    lightMode: 'Ganti ke mode terang',
    password: 'Password',
    submit: 'Masuk',
    submitting: 'Masuk...',
    invalidEmail: 'Format email tidak valid.',
    errors: {
      credentials: 'Email atau password salah.',
      tooManyAttempts: 'Terlalu banyak percobaan. Coba lagi dalam 15 menit.',
      accountNotLinked: 'Akun ini terdaftar dengan metode lain.',
      default: 'Login gagal. Coba lagi.',
    },
  },
};
