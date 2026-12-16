'use client';

import { useEffect, useState } from 'react';
import styles from './learning-backdrop.module.css';

/** Types motivational lines one at a time, in random order. Decorative. */
export function TypedQuotes({ quotes }: { quotes: string[] }) {
  const [text, setText] = useState('');

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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

    timer = setTimeout(() => run(nextQuote(), calm ? Infinity : 1, false), 600);
    return () => clearTimeout(timer);
  }, [quotes]);

  return (
    <p
      aria-hidden="true"
      className="pointer-events-none absolute bottom-10 left-10 max-w-[min(440px,44%)] min-h-[4rem] text-2xl font-semibold leading-snug text-white [text-shadow:0_1px_14px_rgb(0_0_0/0.35)]"
    >
      {text}
      <span className={styles.caret} />
    </p>
  );
}
