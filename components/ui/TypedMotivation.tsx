'use client';

import React, { useEffect, useState } from 'react';
import { MOTIVATION_LINES } from '@/lib/motivation';
import type { LangType } from '@/lib/theme';

const TYPE_MS = 45;
const HOLD_MS = 6000;

/** Types motivational lines one after another, in random order. */
export function TypedMotivation({ lang, style }: { lang: LangType; style?: React.CSSProperties }) {
  // Starts empty, so the server and the browser render the same thing before the random pick
  const [{ index, typed }, setShown] = useState({ index: -1, typed: 0 });

  useEffect(() => {
    const noMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer: ReturnType<typeof setTimeout>;
    let deck: number[] = [];
    let last = -1;

    const next = () => {
      // Every line comes up once before any of them repeats
      if (deck.length === 0) deck = MOTIVATION_LINES.map((_, i) => i).filter((i) => i !== last);
      [last] = deck.splice(Math.floor(Math.random() * deck.length), 1);
      type(last, noMotion ? MOTIVATION_LINES[last][lang].length : 1);
    };
    const type = (line: number, count: number) => {
      setShown({ index: line, typed: count });
      const finished = count >= MOTIVATION_LINES[line][lang].length;
      timer = setTimeout(() => (finished ? next() : type(line, count + 1)), finished ? HOLD_MS : TYPE_MS);
    };

    timer = setTimeout(next, 300);
    return () => clearTimeout(timer);
  }, [lang]);

  const text = MOTIVATION_LINES[index]?.[lang] ?? '';
  return (
    <p style={style}>
      {text.slice(0, typed)}
      <span aria-hidden style={{ position: 'relative' }}>
        <span
          style={{
            position: 'absolute',
            left: 1,
            bottom: '0.05em',
            width: 2,
            height: '1em',
            background: 'currentColor',
            animation: 'typed-caret 1s steps(1) infinite',
          }}
        />
      </span>
      {/* The rest is there but invisible, so words do not jump to the next line while typing */}
      <span style={{ opacity: 0 }}>{text.slice(typed)}</span>
      <style>{`@keyframes typed-caret{50%{opacity:0}}`}</style>
    </p>
  );
}
