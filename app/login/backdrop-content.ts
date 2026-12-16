// Decorative content for the desktop login photo: floating formulas/terms and
// typed motivational lines. Kreativa (en) leans secondary level, Talenta (id)
// primary to lower secondary. Roughly 70% mathematics, 30% other subjects.
import type { LoginLocale } from './copy';

interface BackdropContent {
  formulas: string[]; // TeX
  terms: string[];
  quotes: string[];
}

const r = String.raw;

export const BACKDROP_CONTENT: Record<LoginLocale, BackdropContent> = {
  en: {
    formulas: [
      r`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`,
      r`a^2+b^2=c^2`,
      r`\sin^2\theta+\cos^2\theta=1`,
      r`A=\pi r^2`,
      r`y=mx+c`,
      r`\frac{dy}{dx}=2x`,
      r`\int x^2\,dx=\frac{x^3}{3}+C`,
      r`e^{i\pi}+1=0`,
      r`\sum_{k=1}^{n}k=\frac{n(n+1)}{2}`,
      r`\log_a xy=\log_a x+\log_a y`,
      r`\bar{x}=\frac{\sum x}{n}`,
      r`V=\frac{4}{3}\pi r^3`,
      r`P(A)=\frac{n(A)}{n(S)}`,
      r`(a+b)^2=a^2+2ab+b^2`,
      r`E=mc^2`,
      r`F=ma`,
      r`V=IR`,
      r`PV=nRT`,
      r`6\,\mathrm{CO_2}+6\,\mathrm{H_2O}\rightarrow \mathrm{C_6H_{12}O_6}+6\,\mathrm{O_2}`,
      r`v=u+at`,
    ],
    terms: ['Algebra', 'Geometry', 'Probability', 'Trigonometry', 'Calculus', 'Statistics', 'Photosynthesis', 'Literacy', 'Numeracy'],
    quotes: [
      'Learn today, lead tomorrow.',
      'Every problem you solve makes you a little stronger.',
      'Mistakes are proof that you are trying.',
      'Small steps every day add up to big results.',
      'Curiosity is where all learning begins.',
      'Great things take time. Keep going.',
      'Big dreams start with what you do today.',
      'You are more capable than you think.',
    ],
  },
  id: {
    formulas: [
      r`\frac{1}{2}+\frac{1}{4}=\frac{3}{4}`,
      r`L=p\times l`,
      r`K=2\,(p+l)`,
      r`L=\pi r^2`,
      r`a^2+b^2=c^2`,
      r`7\times 8=56`,
      r`\frac{3}{4}=75\%`,
      r`V=p\times l\times t`,
      r`x+5=12`,
      r`\sqrt{144}=12`,
      r`2^3=8`,
      r`\bar{x}=\frac{\sum x}{n}`,
      r`L=\frac{1}{2}\times a\times t`,
      r`90^\circ+60^\circ+30^\circ=180^\circ`,
      r`\mathrm{H_2O}`,
      r`\mathrm{CO_2}`,
      r`v=\frac{s}{t}`,
      r`F=m\times a`,
      r`1\ \mathrm{km}=1000\ \mathrm{m}`,
      r`\frac{2}{3}>\frac{1}{2}`,
    ],
    terms: ['Pecahan', 'Aljabar', 'Geometri', 'Peluang', 'Statistika', 'KPK & FPB', 'Fotosintesis', 'Literasi', 'Numerasi'],
    quotes: [
      'Belajar hari ini, juara esok hari.',
      'Setiap soal yang kamu taklukkan membuatmu selangkah lebih hebat.',
      'Tidak apa-apa salah, yang penting terus mencoba.',
      'Sedikit demi sedikit, lama-lama menjadi bukit.',
      'Rasa ingin tahu adalah awal dari semua ilmu.',
      'Juara sejati tidak pernah berhenti belajar.',
      'Mimpi besar dimulai dari langkah kecil hari ini.',
      'Kamu lebih mampu daripada yang kamu kira.',
    ],
  },
};
