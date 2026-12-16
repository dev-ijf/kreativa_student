'use client';

import { useEffect, useState } from 'react';
import styles from './learning-backdrop.module.css';

/** Types motivational lines one at a time, in random order. Decorative. */
const PLACEMENT = {
  // Bottom-left of the desktop photo
  photo: 'absolute bottom-10 left-10 max-w-[min(440px,44%)] min-h-[4rem] text-2xl font-semibold leading-snug [text-shadow:0_1px_14px_rgb(0_0_0/0.35)]',
  // Mobile: between the sign-in options and the footer; two lines reserved so nothing jumps
  panel: 'relative z-10 mt-4 w-full max-w-sm min-h-[3rem] text-center text-base font-medium leading-snug text-white/90 lg:hidden',
};

export function TypedQuotes({ quotes, placement }: { quotes: string[]; placement: keyof typeof PLACEMENT }) {
  const [text, setText] = useState('');

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const desktop = window.matchMedia('(min-width: 1024px)');
    let order: number[] = [];
    let last = -1;
    let timer: ReturnType<typeof setTimeout>;

    const nextQuote = () => {
      if (order.length === 0) {
        order = quotes.map((_, i) => i).sort(() => Math.random() - 0.5);
        if (order.length > 1 && order[0] === last) order.push(order.shift()!);
      }
      last = order.shift()!;
      return quotes[last];
    };

    const run = (quote: string, length: number, erasing: boolean) => {
      setText(quote.slice(0, length));
      if (calm) {
        timer = setTimeout(() => run(nextQuote(), Infinity, false), 7000);
      } else if (!erasing && length < quote.length) {
        const pause = /[,.]/.test(quote[length - 1] ?? '') ? 260 : 0;
        timer = setTimeout(() => run(quote, length + 1, false), 38 + Math.random() * 55 + pause);
      } else if (!erasing) {
        timer = setTimeout(() => run(quote, length, true), 3600);
      } else if (length > 0) {
        timer = setTimeout(() => run(quote, length - 1, true), 16);
      } else {
        timer = setTimeout(() => run(nextQuote(), 1, false), 500);
      }
    };

    // Only the copy that is on screen types: the photo on desktop, the panel on mobile
    const sync = () => {
      clearTimeout(timer);
      setText('');
      if (desktop.matches === (placement === 'photo')) {
        timer = setTimeout(() => run(nextQuote(), calm ? Infinity : 1, false), 600);
      }
    };
    sync();
    desktop.addEventListener('change', sync);
    return () => {
      clearTimeout(timer);
      desktop.removeEventListener('change', sync);
    };
  }, [quotes, placement]);

  return (
    <p
      aria-hidden="true"
      className={`pointer-events-none text-white ${PLACEMENT[placement]}`}
    >
      {text}
      <span className={styles.caret} />
    </p>
  );
}
