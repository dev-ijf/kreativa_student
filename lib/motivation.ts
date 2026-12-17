import type { LangType } from '@/lib/theme';

/** One line a day under the greeting on the start page. Keep them short: they share the card with the stats. */
const LINES: Record<LangType, string>[] = [
  { id: 'Sedikit demi sedikit, yang sulit jadi terbiasa.', en: 'Little by little, hard things become familiar.' },
  { id: 'Salah itu biasa. Yang penting, coba lagi.', en: 'Mistakes are normal. What matters is trying again.' },
  { id: 'Sepuluh soal hari ini, satu langkah lebih dekat ke targetmu.', en: 'Ten questions today, one step closer to your goal.' },
  { id: 'Kamu tidak harus sempurna, cukup lebih baik dari kemarin.', en: 'You need not be perfect, just better than yesterday.' },
  { id: 'Soal sulit adalah cara otakmu bertambah kuat.', en: 'Hard questions are how your brain gets stronger.' },
  { id: 'Mulai dari satu soal dulu. Sisanya akan mengikuti.', en: 'Start with one question. The rest will follow.' },
  { id: 'Belum bisa bukan berarti tidak bisa.', en: 'Not yet does not mean never.' },
  { id: 'Usaha kecil yang rutin mengalahkan belajar semalaman.', en: 'Small, steady effort beats an all-nighter.' },
  { id: 'Pelan tidak apa-apa, asal jangan berhenti.', en: 'Slow is fine, as long as you keep going.' },
  { id: 'Berani bertanya adalah tanda kamu sedang belajar.', en: 'Asking questions is a sign that you are learning.' },
  { id: 'Dirimu nanti akan berterima kasih atas usahamu hari ini.', en: 'Your future self will thank you for today.' },
  { id: 'Setiap ahli pernah jadi pemula.', en: 'Every expert was once a beginner.' },
  { id: 'Fokus sebentar sekarang, bangga lebih lama nanti.', en: 'Focus a little now, be proud for longer.' },
  { id: 'Bandingkan dirimu dengan kemarin, bukan dengan orang lain.', en: 'Compare yourself with yesterday, not with others.' },
];

export function motivationFor(date: Date, lang: LangType): string {
  const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return LINES[day % LINES.length][lang];
}
