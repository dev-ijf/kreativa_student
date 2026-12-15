'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

type SoundKey = 'correct' | 'wrong' | 'streak3' | 'streak5' | 'streak10' | 'complete' | 'levelUp';

let audioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.3) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime);
  osc.stop(ctx.currentTime + duration);
}

function playSequence(notes: [number, number][], type: OscillatorType = 'sine', volume = 0.3) {
  const ctx = getAudioCtx();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume();
  let offset = 0;
  for (const [freq, dur] of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + offset);
    gain.gain.setValueAtTime(volume, ctx.currentTime + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + offset);
    osc.stop(ctx.currentTime + offset + dur);
    offset += dur * 0.7;
  }
}

const SOUND_FNS: Record<SoundKey, () => void> = {
  correct: () => playSequence([[523, 0.08], [659, 0.08], [784, 0.15]], 'sine', 0.25),
  wrong: () => playSequence([[350, 0.12], [280, 0.2]], 'square', 0.15),
  streak3: () => playSequence([[523, 0.07], [659, 0.07], [784, 0.07], [1047, 0.15]], 'sine', 0.2),
  streak5: () => playSequence([[587, 0.06], [698, 0.06], [880, 0.06], [1047, 0.06], [1175, 0.15]], 'triangle', 0.25),
  streak10: () => playSequence([[523, 0.05], [659, 0.05], [784, 0.05], [1047, 0.05], [1319, 0.05], [1568, 0.2]], 'triangle', 0.3),
  complete: () => playSequence([[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]], 'sine', 0.3),
  levelUp: () => playSequence([[440, 0.08], [554, 0.08], [659, 0.08], [880, 0.08], [1109, 0.2]], 'triangle', 0.3),
};

export function useSound() {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    try {
      const saved = localStorage.getItem('kreativa_sound');
      if (saved === 'false') setSoundEnabled(false);
    } catch {
      // ignore
    }
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('kreativa_sound', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const playSound = useCallback(
    (key: SoundKey) => {
      if (!soundEnabled) return;
      try {
        SOUND_FNS[key]();
      } catch {
        // ignore audio errors
      }
    },
    [soundEnabled]
  );

  return { soundEnabled, toggleSound, playSound };
}
