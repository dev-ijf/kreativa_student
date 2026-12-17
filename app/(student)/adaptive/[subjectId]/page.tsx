'use client';

import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { useApp } from '@/lib/theme';
import { useBreakpoint } from '@/hooks/useBreakpoint';
import { useSound } from '@/hooks/useSound';
import { Btn, Badge, Ring } from '@/components/ui';
import { MathText } from '@/components/ui/MathText';
import { QUESTIONS_PER_SESSION } from '@/lib/quiz/cache';
import { useLevelName } from '@/hooks/useLevelName';
import { QuestionChart } from '@/components/ui/QuestionChart';
import { getSubjectMeta, getSubjectBg, localizedSubjectName } from '@/lib/subjects';
import { mcOptionMatches } from '@/lib/quiz/answer-match';
import { getMasteryLabelLocalized, masteryToPct } from '@/lib/irt/engine';
import confetti from 'canvas-confetti';
import { ArrowRight, ChevronDown, Flame, PartyPopper, Timer, TrendingDown, TrendingUp, Volume2, VolumeX, X } from 'lucide-react';
import { useStudentCopy } from '@/lib/student-copy';

const fadeIn = { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.12 } };

type Phase = 'loading' | 'prestart' | 'active' | 'feedback' | 'result' | 'error';

interface SubjectInfo {
  id: number;
  stage?: string;
  otherGrade?: number | null;
  name: string;
  nameEn?: string;
  nameId?: string;
  mastery: number;
  theta: number;
  recentTests: { date: string; score: number; mastery: number }[];
  blooms: Record<string, number>;
}

interface Question {
  id: number;
  text: string;
  options: string[];
  difficulty: number;
  bloomsTaxonomy: string;
  hints: string[];
  questionType: 'multiple_choice' | 'true_false' | 'short_answer';
  chartType: string | null;
  chartData: unknown;
  illustrationUrl: string | null;
  numericEntry?: boolean;
  similar?: boolean;
  otherGrade?: { number: number; higher: boolean } | null;
}

interface SubmitResult {
  isCorrect: boolean;
  score: number;
  streak: number;
  theta: number;
  explanation: string;
  hints: string[] | null | unknown;
  correctAnswer: string;
  done: boolean;
  progress: { current: number; total: number; theta: number };
}

interface ReviewItem {
  n: number;
  questionText: string;
  studentAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  bloomsTaxonomy?: string;
  similar?: boolean;
}

interface ResultSummary {
  totalScore: number;
  correctCount: number;
  totalQuestions: number;
  maxStreak: number;
  masteryStart: number;
  masteryEnd: number;
  reviews: ReviewItem[];
}

const QUESTION_TIME_SEC = 60;

function safeArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x));
  if (typeof v === 'string') {
    try {
      const p = JSON.parse(v);
      return Array.isArray(p) ? p.map((x) => String(x)) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export default function QuizSessionPage() {
  const params = useParams();
  const router = useRouter();
  const { C, t, lang, fs, dark } = useApp();
  const tx = useStudentCopy();
  const bp = useBreakpoint();
  const { soundEnabled, toggleSound, playSound } = useSound();
  const levelName = useLevelName();

  const subjectIdNum = useMemo(() => {
    const v = (params as { subjectId?: string }).subjectId;
    const n = parseInt(String(v ?? ''), 10);
    return Number.isFinite(n) ? n : NaN;
  }, [params]);
  // Set when the subject was chosen under "Pilih Mapel Lain"
  const stage = useSearchParams().get('stage');

  const [phase, setPhase] = useState<Phase>('loading');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [subject, setSubject] = useState<SubjectInfo | null>(null);

  const [question, setQuestion] = useState<Question | null>(null);
  const [progress, setProgress] = useState<{ current: number; total: number; theta: number } | null>(null);

  const [selectedMc, setSelectedMc] = useState<number | null>(null);
  const [selectedTf, setSelectedTf] = useState<'true' | 'false' | null>(null);
  const [shortAns, setShortAns] = useState<string>('');

  const [feedback, setFeedback] = useState<SubmitResult | null>(null);
  const [showExplanation, setShowExplanation] = useState(false);
  const [showHints, setShowHints] = useState(false);

  const [streak, setStreak] = useState(0);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [theta, setTheta] = useState(0);
  const [startTheta, setStartTheta] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);

  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SEC);
  const [masteryArrow, setMasteryArrow] = useState<'up' | 'down' | null>(null);
  const [leaving, setLeaving] = useState(false);
  const elapsedRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [resultSummary, setResultSummary] = useState<ResultSummary | null>(null);
  const [similarOffer, setSimilarOffer] = useState<Question | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFetchingNext, setIsFetchingNext] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isRestarting, setIsRestarting] = useState(false);

  // Holds pre-fetched next question data so handleNext is instant.
  const prefetchedRef = useRef<
    | { question: Question; progress: { current: number; total: number; theta: number } }
    | { done: true }
    | null
  >(null);

  const meta = useMemo(() => getSubjectMeta(subject?.name), [subject?.name]);
  const isFb = phase === 'feedback';
  const isOk = isFb && !!feedback?.isCorrect;
  const pct = masteryToPct(theta);

  // Bootstrap: load subject info + start session.
  useEffect(() => {
    if (!subjectIdNum || Number.isNaN(subjectIdNum)) {
      setErrorMsg('');
      setPhase('error');
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const sjRes = await fetch('/api/subjects');
        if (!sjRes.ok) throw new Error('Failed to load subjects');
        const sj = await sjRes.json();
        const own = (sj?.subjects ?? []) as SubjectInfo[];
        const others = (sj?.others ?? []) as SubjectInfo[];
        const subj =
          (stage ? others.find((s) => Number(s.id) === subjectIdNum && s.stage === stage) : undefined) ??
          own.find((s) => Number(s.id) === subjectIdNum);
        if (!mounted) return;
        if (subj) {
          setSubject(subj);
          setTheta(Number(subj.theta ?? 0));
          setStartTheta(Number(subj.theta ?? 0));
        } else {
          setSubject({
            id: subjectIdNum,
            name: 'Subject',
            mastery: 0,
            theta: 0,
            recentTests: [],
            blooms: {},
          });
        }

        const startRes = await fetch('/api/quiz/session/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subjectId: subjectIdNum, stage }),
        });
        const startData = await startRes.json();
        if (!mounted) return;
        if (!startRes.ok || startData?.error) {
          setErrorMsg(startData?.code ?? '');
          setPhase('error');
          return;
        }
        if (startData?.session) {
          setTheta(Number(startData.session.theta ?? 0));
          setStartTheta(Number(startData.session.startTheta ?? startData.session.theta ?? 0));
        }
        setPhase('prestart');
      } catch (e) {
        console.error('startSession error', e);
        if (mounted) {
          setErrorMsg('NETWORK');
          setPhase('error');
        }
      }
    })();
    return () => {
      mounted = false;
    };
  }, [subjectIdNum, stage]);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const fetchNext = useCallback(async () => {
    try {
      const r = await fetch(`/api/quiz/next?subjectId=${subjectIdNum}`);
      const data = await r.json();
      if (!r.ok) {
        setErrorMsg(data?.code ?? '');
        setPhase('error');
        return;
      }
      if (data?.done) {
        await endSession();
        return;
      }
      setQuestion(data.question as Question);
      setProgress(data.progress);
      setSelectedMc(null);
      setSelectedTf(null);
      setShortAns('');
      setFeedback(null);
      setShowExplanation(false);
      setShowHints(false);
      setTimeLeft(QUESTION_TIME_SEC);
      elapsedRef.current = 0;
      setMasteryArrow(null);
      setPhase('active');
    } catch (e) {
      console.error('fetchNext error', e);
      setErrorMsg('NETWORK');
      setPhase('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectIdNum]);

  // Fires in the background during the feedback phase to make Next instant.
  const prefetchNext = useCallback(async () => {
    try {
      const r = await fetch(`/api/quiz/next?subjectId=${subjectIdNum}`);
      const data = await r.json();
      if (!r.ok) { prefetchedRef.current = null; return; }
      prefetchedRef.current = data?.done
        ? { done: true }
        : { question: data.question as Question, progress: data.progress };
    } catch {
      prefetchedRef.current = null;
    }
  }, [subjectIdNum]);

  const endSession = useCallback(async () => {
    stopTimer();
    try {
      const r = await fetch('/api/quiz/session/end', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectId: subjectIdNum }),
      });
      const data = await r.json();
      if (r.ok) {
        setResultSummary({
          totalScore: Number(data.totalScore ?? score),
          correctCount: Number(data.correctCount ?? correctCount),
          totalQuestions: Number(data.totalQuestions ?? progress?.current ?? 0),
          maxStreak: Number(data.maxStreak ?? maxStreak),
          masteryStart: Number(data.masteryStart ?? Math.round(startTheta * 100)),
          masteryEnd: Number(data.masteryEnd ?? Math.round(theta * 100)),
          reviews: Array.isArray(data.reviews) ? data.reviews : [],
        });
      } else {
        setResultSummary({
          totalScore: score,
          correctCount,
          totalQuestions: progress?.current ?? 0,
          maxStreak,
          masteryStart: Math.round(startTheta * 100),
          masteryEnd: Math.round(theta * 100),
          reviews: [],
        });
      }
      try {
        if (soundEnabled) playSound('complete');
        confetti({ particleCount: 80, spread: 70, origin: { y: 0.5 } });
      } catch {
        // no-op
      }
      setPhase('result');
    } catch (e) {
      console.error('endSession error', e);
      setErrorMsg('NETWORK');
      setPhase('error');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subjectIdNum, score, correctCount, progress, maxStreak, startTheta, theta]);

  const submitAnswer = useCallback(
    async (override?: string, timedOut = false) => {
      if (!question) return;
      stopTimer();
      setIsSubmitting(true);
      const answerVal = (() => {
        if (override !== undefined) return override;
        if (question.questionType === 'multiple_choice')
          return selectedMc != null && question.options[selectedMc] != null
            ? question.options[selectedMc]
            : '';
        if (question.questionType === 'true_false')
          return selectedTf ?? '';
        return shortAns.trim();
      })();
      const elapsed = Math.min(QUESTION_TIME_SEC, elapsedRef.current);
      try {
        const r = await fetch('/api/quiz/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subjectId: subjectIdNum,
            questionId: question.id,
            answer: answerVal,
            timeTaken: elapsed,
            timedOut,
            similar: question.similar === true,
          }),
        });
        const data = (await r.json()) as SubmitResult & { code?: string };
        if (!r.ok) {
          setErrorMsg(data?.code ?? '');
          setPhase('error');
          return;
        }
        setMasteryArrow(data.isCorrect ? 'up' : 'down');
        setSimilarOffer(null);
        setFeedback(data);
        setStreak(Number(data.streak ?? 0));
        setMaxStreak((m) => Math.max(m, Number(data.streak ?? 0)));
        setTheta(Number(data.theta ?? 0));
        if (data.isCorrect) {
          setScore((s) => s + Number(data.score ?? 0));
          setCorrectCount((c) => c + 1);
          if (soundEnabled) {
            const newStreak = Number(data.streak ?? 0);
            if (newStreak >= 10) playSound('streak10');
            else if (newStreak >= 5) playSound('streak5');
            else if (newStreak >= 3) playSound('streak3');
            else playSound('correct');
          }
          try {
            confetti({
              particleCount: data.streak >= 5 ? 60 : 30,
              spread: 60,
              origin: { y: 0.6 },
            });
          } catch {
            // ignore
          }
        } else if (soundEnabled) {
          playSound('wrong');
        }
        setIsSubmitting(false);
        setPhase('feedback');
        // Start pre-fetching the next question so handleNext can be instant.
        if (!data.done) {
          prefetchedRef.current = null;
          prefetchNext();
        }
      } catch (e) {
        console.error('submit error', e);
        setIsSubmitting(false);
        setErrorMsg('NETWORK');
        setPhase('error');
      }
    },
    [question, selectedMc, selectedTf, shortAns, subjectIdNum, stopTimer, soundEnabled, playSound, prefetchNext]
  );

  const submitRef = useRef(submitAnswer);
  useEffect(() => {
    submitRef.current = submitAnswer;
  }, [submitAnswer]);

  useEffect(() => {
    if (phase !== 'feedback' || !feedback || feedback.isCorrect || question?.similar) {
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/quiz/next?subjectId=${subjectIdNum}&similar=1`);
        const data = await r.json();
        if (cancelled || !r.ok || data?.similar === false || !data?.question) return;
        setSimilarOffer({ ...(data.question as Question), similar: true });
      } catch {
        if (!cancelled) setSimilarOffer(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [phase, feedback, question?.similar, question?.id, subjectIdNum]);

  const takeSimilar = () => {
    if (!similarOffer) return;
    prefetchedRef.current = null;
    setQuestion(similarOffer);
    setSimilarOffer(null);
    setSelectedMc(null);
    setSelectedTf(null);
    setShortAns('');
    setFeedback(null);
    setShowExplanation(false);
    setShowHints(false);
    setTimeLeft(QUESTION_TIME_SEC);
    elapsedRef.current = 0;
    setMasteryArrow(null);
    setPhase('active');
  };

  // Timer restarts only when the question changes, not when the selected option changes.
  useEffect(() => {
    if (phase !== 'active') return;
    elapsedRef.current = 0;
    setTimeLeft(QUESTION_TIME_SEC);
    timerRef.current = setInterval(() => {
      elapsedRef.current += 1;
      const left = Math.max(0, QUESTION_TIME_SEC - elapsedRef.current);
      setTimeLeft(left);
      if (left === 0) {
        stopTimer();
        submitRef.current('', true);
      }
    }, 1000);
    return () => stopTimer();
  }, [phase, question?.id, stopTimer]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => stopTimer();
  }, [stopTimer]);

  // Handlers
  const handleStart = async () => {
    setIsStarting(true);
    setPhase('loading');
    await fetchNext();
    setIsStarting(false);
  };
  const handleNext = async () => {
    if (feedback?.done) {
      setIsFetchingNext(true);
      await endSession();
      setIsFetchingNext(false);
      return;
    }
    // Use the pre-fetched question if ready; otherwise fall back to a live fetch.
    const pf = prefetchedRef.current;
    if (pf !== null) {
      prefetchedRef.current = null;
      if ('done' in pf) {
        setIsFetchingNext(true);
        await endSession();
        setIsFetchingNext(false);
        return;
      }
      setQuestion(pf.question);
      setProgress(pf.progress);
      setSelectedMc(null);
      setSelectedTf(null);
      setShortAns('');
      setFeedback(null);
      setShowExplanation(false);
      setShowHints(false);
      setTimeLeft(QUESTION_TIME_SEC);
      elapsedRef.current = 0;
      setMasteryArrow(null);
      setPhase('active');
    } else {
      setIsFetchingNext(true);
      setPhase('loading');
      await fetchNext();
      setIsFetchingNext(false);
    }
  };
  const handleBack = () => {
    stopTimer();
    router.push('/adaptive');
  };
  const handlePlayAgain = () => {
    if (isRestarting) return;
    setIsRestarting(true);
    setResultSummary(null);
    setPhase('loading');
    setStartTheta(theta);
    setScore(0);
    setCorrectCount(0);
    setStreak(0);
    setMaxStreak(0);
    prefetchedRef.current = null;
    (async () => {
      try {
        const startRes = await fetch('/api/quiz/session/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subjectId: subjectIdNum, stage, forceNew: true }),
        });
        if (!startRes.ok) {
          const d = await startRes.json().catch(() => ({}));
          setErrorMsg((d as { code?: string }).code ?? '');
          setPhase('error');
          return;
        }
        await fetchNext();
      } catch (e) {
        console.error('replay error', e);
        setErrorMsg('NETWORK');
        setPhase('error');
      } finally {
        setIsRestarting(false);
      }
    })();
  };

  const canSubmit = (() => {
    if (!question) return false;
    if (question.questionType === 'multiple_choice') return selectedMc !== null;
    if (question.questionType === 'true_false') return selectedTf !== null;
    return shortAns.trim().length > 0;
  })();

  // ----------------------------- RENDER -----------------------------

  if (phase === 'loading') {
    return (
      <motion.div {...fadeIn}
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: C.bg,
          padding: 32,
          color: C.textSub,
        }}
      >
        {t.loading}
      </motion.div>
    );
  }

  if (phase === 'error') {
    return (
      <motion.div {...fadeIn}
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: C.bg,
          padding: 32,
          flexDirection: 'column',
          gap: 14,
        }}
      >
        <div style={{ color: C.text, fontSize: fs(16), fontWeight: 600, textAlign: 'center', maxWidth: 420 }}>
          {tx.adaptiveErrors[errorMsg] ?? tx.errorRetry}
        </div>
        <Btn onClick={handleBack} ghost>
          {t.backBtn}
        </Btn>
      </motion.div>
    );
  }

  if (phase === 'prestart') {
    const sName = subject ? localizedSubjectName(subject, lang) : 'Subject';
    const sPct = masteryToPct(subject?.theta ?? 0);
    return (
      <motion.div {...fadeIn}
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: C.bg,
          padding: bp.isMobile ? 14 : 40,
          paddingBottom: bp.isMobile ? 96 : 40,
        }}
      >
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 20,
            padding: bp.isMobile ? '24px 18px' : '44px 48px',
            maxWidth: 460,
            width: '100%',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: 60,
              height: 60,
              borderRadius: 15,
              background: getSubjectBg(meta, dark),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 26,
              color: meta.color,
              fontWeight: 800,
              margin: '0 auto 14px',
            }}
          >
            {meta.icon}
          </div>
          <div style={{ fontSize: fs(23), fontWeight: 800, color: C.text }}>{sName}</div>
          <div style={{ fontSize: fs(16), color: C.textSub, margin: '4px 0 16px' }}>
            {subject?.otherGrade != null ? `${tx.gradeNo(subject.otherGrade)} · ` : levelName ? `${levelName} · ` : ''}{QUESTIONS_PER_SESSION} {t.questionsPerSession}
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
            <Ring pct={sPct} color={meta.color} size={80} label={t.masteryLabel} />
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              marginBottom: 18,
            }}
          >
            <span style={{ fontSize: fs(15), color: C.textSub }}>{t.sound}</span>
            <button
              onClick={toggleSound}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                border: `1px solid ${C.border}`,
                borderRadius: 7,
                background: soundEnabled ? C.brandLight : C.bg,
                color: soundEnabled ? C.brand : C.textSub,
                fontFamily: 'inherit',
                fontSize: fs(14),
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {soundEnabled ? <Volume2 size={15} aria-hidden /> : <VolumeX size={15} aria-hidden />}
              {soundEnabled ? tx.soundOn : tx.soundOff}
            </button>
          </div>
          <Btn
            onClick={handleStart}
            lg
            full
            disabled={isStarting}
            style={{ opacity: isStarting ? 0.75 : 1, transition: 'opacity 0.15s' }}
          >
            {isStarting ? '...' : t.startNow}
          </Btn>
          <button
            onClick={handleBack}
            style={{
              marginTop: 12,
              background: 'none',
              border: 'none',
              color: C.textMuted,
              fontSize: fs(15),
              cursor: 'pointer',
            }}
          >
            {t.backBtn}
          </button>
        </div>
      </motion.div>
    );
  }

  if (phase === 'result' && resultSummary) {
    const masteryDelta = resultSummary.masteryEnd - resultSummary.masteryStart;
    const accuracy = resultSummary.totalQuestions > 0
      ? Math.round((resultSummary.correctCount / resultSummary.totalQuestions) * 100)
      : 0;
    return (
      <motion.div {...fadeIn}
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: C.bg,
          padding: bp.isMobile ? 14 : 40,
          paddingBottom: bp.isMobile ? 96 : 40,
        }}
      >
        <div
          style={{
            background: C.surface,
            border: `1px solid ${C.border}`,
            borderRadius: 20,
            padding: bp.isMobile ? '24px 18px' : '44px 48px',
            maxWidth: 500,
            width: '100%',
            textAlign: 'center',
          }}
        >
          <div
            aria-hidden
            style={{
              width: 76, height: 76, margin: '0 auto 14px', borderRadius: 24, background: C.brand, color: '#fff',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <PartyPopper size={40} />
          </div>
          <div style={{ fontSize: fs(25), fontWeight: 800, color: C.text }}>
            {t.sessionDone}
          </div>
          <div style={{ fontSize: fs(16), color: C.textSub, margin: '6px 0 20px' }}>
            {subject ? localizedSubjectName(subject, lang) : ''} — {tx.questionCount(resultSummary.totalQuestions)}
          </div>

          {/* Big score highlight */}
          <div
            style={{
              background: C.brandLight,
              borderRadius: 16,
              padding: '20px 16px',
              marginBottom: 16,
            }}
          >
            <div style={{ fontSize: fs(13), fontWeight: 600, color: C.textSub, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              {t.score}
            </div>
            <div style={{ fontSize: fs(42), fontWeight: 900, color: dark ? C.text : C.brand, lineHeight: 1.1 }}>
              {resultSummary.totalScore}
            </div>
          </div>

          {/* Mastery delta */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              marginBottom: 16,
              padding: '12px 16px',
              background: C.bg,
              borderRadius: 12,
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: fs(13), color: C.textMuted, textTransform: 'uppercase' }}>{t.before}</div>
              <div style={{ fontSize: fs(21), fontWeight: 800, color: C.textSub }}>{resultSummary.masteryStart}%</div>
            </div>
            <div style={{ fontSize: fs(21), color: masteryDelta >= 0 ? C.green : C.red, fontWeight: 700 }}>
              <ArrowRight size={20} aria-hidden style={{ display: 'block' }} />
            </div>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: fs(13), color: C.textMuted, textTransform: 'uppercase' }}>{t.after}</div>
              <div style={{ fontSize: fs(21), fontWeight: 800, color: meta.color }}>{resultSummary.masteryEnd}%</div>
            </div>
            {masteryDelta !== 0 && (
              <div
                style={{
                  fontSize: fs(14),
                  fontWeight: 700,
                  padding: '3px 8px',
                  borderRadius: 6,
                  background: masteryDelta > 0 ? C.greenLight : C.redLight,
                  color: masteryDelta > 0 ? C.green : C.red,
                }}
              >
                {masteryDelta > 0 ? '+' : ''}{masteryDelta}%
              </div>
            )}
          </div>

          {/* Stats grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 8,
              marginBottom: 20,
            }}
          >
            <div style={{ background: C.bg, borderRadius: 10, padding: '12px 8px' }}>
              <div style={{ fontSize: fs(13), color: C.textMuted, textTransform: 'uppercase', letterSpacing: '.4px' }}>
                {t.correct}
              </div>
              <div style={{ fontSize: fs(23), fontWeight: 800, color: C.green }}>
                {resultSummary.correctCount}/{resultSummary.totalQuestions}
              </div>
              <div style={{ fontSize: fs(13), color: C.textSub }}>{accuracy}%</div>
            </div>
            <div style={{ background: C.bg, borderRadius: 10, padding: '12px 8px' }}>
              <div style={{ fontSize: fs(13), color: C.textMuted, textTransform: 'uppercase', letterSpacing: '.4px' }}>
                {t.maxStreak}
              </div>
              <div style={{ fontSize: fs(23), fontWeight: 800, color: C.amber }}>
                {resultSummary.maxStreak}×
              </div>
              <div style={{ fontSize: fs(13), color: C.textSub }}>{t.combo}</div>
            </div>
            <div style={{ background: C.bg, borderRadius: 10, padding: '12px 8px' }}>
              <div style={{ fontSize: fs(13), color: C.textMuted, textTransform: 'uppercase', letterSpacing: '.4px' }}>
                {t.masteryLabel}
              </div>
              <div style={{ fontSize: fs(23), fontWeight: 800, color: meta.color }}>
                {resultSummary.masteryEnd}%
              </div>
              <div style={{ fontSize: fs(13), color: C.textSub }}>{t.masteryLabel}</div>
            </div>
          </div>

          {resultSummary.reviews.length > 0 && (
            <div style={{ textAlign: 'left', marginBottom: 16 }}>
              <div style={{ fontSize: fs(14), fontWeight: 800, color: C.text, marginBottom: 8 }}>
                {t.understanding}: {getMasteryLabelLocalized(resultSummary.masteryEnd / 100, t)}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {Object.entries(
                  resultSummary.reviews.reduce<Record<string, { ok: number; n: number }>>((acc, item) => {
                    const key = (item.bloomsTaxonomy || 'C1').slice(0, 2);
                    const row = acc[key] ?? { ok: 0, n: 0 };
                    row.n += 1;
                    if (item.isCorrect) row.ok += 1;
                    acc[key] = row;
                    return acc;
                  }, {})
                )
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([key, row]) => {
                    const strong = row.ok === row.n;
                    return (
                      <div key={key} style={{ display: 'flex', justifyContent: 'space-between', fontSize: fs(13), color: C.textSub }}>
                        <span>{key}</span>
                        <span style={{ fontWeight: 700, color: strong ? C.green : C.red }}>
                          {row.ok}/{row.n} · {strong ? t.mastered : t.needsPractice}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {resultSummary.reviews.length > 0 && (
            <div style={{ textAlign: 'left', marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {resultSummary.reviews.map((item, i) => (
                <div
                  key={i}
                  style={{
                    background: C.bg,
                    borderRadius: 10,
                    padding: '10px 12px',
                    borderLeft: `3px solid ${item.isCorrect ? C.green : C.red}`,
                  }}
                >
                  <div style={{ fontSize: fs(13), fontWeight: 700, color: item.isCorrect ? C.green : C.red, marginBottom: 4 }}>
                    {item.n}. {item.similar ? `${t.similarTag} · ` : ''}{item.isCorrect ? t.correct_fb : t.wrong_fb}
                  </div>
                  <div style={{ fontSize: fs(14), color: C.text, marginBottom: 4 }}>
                    <MathText text={item.questionText} />
                  </div>
                  <div style={{ fontSize: fs(13), color: C.textSub }}>
                    {t.yourAnswer}: <MathText text={item.studentAnswer || '—'} />
                  </div>
                  {!item.isCorrect && (
                    <div style={{ fontSize: fs(13), color: C.textSub }}>
                      {t.correctAnswer}: <MathText text={item.correctAnswer} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: 10,
              justifyContent: 'center',
              flexWrap: 'wrap',
            }}
          >
            <Btn onClick={handlePlayAgain} disabled={isRestarting} style={{ opacity: isRestarting ? 0.75 : 1, transition: 'opacity 0.15s' }}>
              {isRestarting ? '...' : t.playAgain}
            </Btn>
            <Btn
              onClick={() => {
                setLeaving(true);
                router.push('/adaptive');
              }}
              disabled={leaving}
              ghost
            >
              {leaving ? t.loading : tx.backToPractice}
            </Btn>
          </div>
        </div>
      </motion.div>
    );
  }

  // Active or feedback phase
  if (!question || !progress) {
    return (
      <motion.div {...fadeIn}
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: C.bg,
          padding: 32,
          color: C.textSub,
        }}
      >
        {t.loadingQuestion}
      </motion.div>
    );
  }

  const hintsList = isFb
    ? safeArray(feedback?.hints)
    : question.hints || [];

  return (
    <div
      style={{
        flex: 1,
        background: C.bg,
        overflowY: 'auto',
        paddingBottom: bp.isMobile ? 80 : 0,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 99,
          background: C.surface,
          borderBottom: `1px solid ${C.border}`,
          padding: bp.isMobile ? '10px 14px' : '12px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: bp.isMobile ? 8 : 10,
          flexWrap: 'wrap',
        }}
      >
        <button
          onClick={handleBack}
          aria-label={tx.back}
          style={{ display: 'flex', background: 'none', border: 'none', color: C.textSub, cursor: 'pointer', padding: 6, marginLeft: -6 }}
        >
          <X size={20} />
        </button>
        <span style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>
          {subject ? localizedSubjectName(subject, lang) : ''}
        </span>
        <div
          style={{
            display: 'flex',
            gap: 6,
            flex: 1,
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
            <div style={{ flex: 1, minWidth: 40, maxWidth: 320, height: 6, borderRadius: 3, background: C.border, overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${((isFb ? progress.current : progress.current - 1) / progress.total) * 100}%`,
                  background: C.brand,
                  borderRadius: 3,
                  transition: 'width 0.3s',
                }}
              />
            </div>
            <span style={{ fontSize: fs(13), fontWeight: 600, color: C.textSub, whiteSpace: 'nowrap' }}>
              {progress.current}/{progress.total}
            </span>
          </div>
          {streak >= 3 && (
            <span
              style={{
                fontSize: fs(14),
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: 999,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                background: C.amberLight,
                color: C.amber,
              }}
            >
              <Flame size={14} aria-hidden /> {streak}×
            </span>
          )}
          <span
            style={{
              fontSize: fs(14),
              fontWeight: 500,
              padding: '4px 10px',
              borderRadius: 999,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              background: masteryArrow === 'down' ? C.redLight : C.greenLight,
              color: masteryArrow === 'down' ? C.red : C.green,
            }}
          >
            {masteryArrow === 'down' ? <TrendingDown size={14} aria-hidden /> : masteryArrow === 'up' ? <TrendingUp size={14} aria-hidden /> : null} {pct}%
          </span>
        </div>
        <button
          onClick={toggleSound}
          aria-label={t.sound}
          aria-pressed={soundEnabled}
          style={{
            display: 'flex',
            background: C.surface2,
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: 7,
            cursor: 'pointer',
            fontSize: fs(15),
            color: C.textSub,
          }}
        >
          {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
        </button>
      </div>
      <div style={{ height: 5, background: C.border, flexShrink: 0 }}>
        <div
          style={{
            height: 5,
            transition: 'width 1s linear, background .3s',
            width: isFb ? '100%' : `${(timeLeft / QUESTION_TIME_SEC) * 100}%`,
            background: isFb
              ? isOk
                ? C.green
                : C.red
              : timeLeft < 10
              ? C.red
              : timeLeft < 20
              ? C.amber
              : C.brand,
          }}
        />
      </div>
      <div style={{ padding: bp.isMobile ? '12px' : '20px 32px', flex: 1 }}>
        <div
          style={{
            background: C.surface,
            border: `1.5px solid ${
              isFb ? (isOk ? C.green : C.red) : C.border
            }`,
            borderRadius: 16,
            padding: bp.isMobile ? '15px' : '26px 30px',
            maxWidth: bp.isDesktop ? 760 : '100%',
            margin: '0 auto',
          }}
        >
          {isFb && feedback && (
            <div
              style={{
                background: isOk ? C.greenLight : C.redLight,
                borderRadius: 10,
                padding: '12px 14px',
                marginBottom: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    background: isOk ? C.green : C.red,
                    color: '#fff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 15,
                  }}
                >
                  {isOk ? '✓' : '✗'}
                </div>
                <div>
                  <div
                    style={{
                      fontSize: fs(17),
                      fontWeight: 800,
                      color: isOk ? C.green : C.red,
                    }}
                  >
                    {isOk ? t.correct_fb : t.wrong_fb}
                  </div>
                  <div style={{ fontSize: fs(14), color: isOk ? C.green : C.red }}>
                    {isOk ? `${t.streakLbl} ${streak}×` : t.canRepeat}
                  </div>
                </div>
              </div>
              {isOk && (
                <div style={{ textAlign: 'right' }}>
                  <div
                    style={{ fontSize: 22, fontWeight: 900, color: C.green }}
                  >
                    +{Number(feedback.score)}
                  </div>
                  <div style={{ fontSize: 10, color: C.green }}>{t.pts}</div>
                </div>
              )}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: 6,
              marginBottom: 10,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <Badge bg={C.bg} color={C.textSub}>
              {t.diffLabel}{' '}
              {(() => {
                const d = Number(question.difficulty);
                return d >= 1 ? Math.round(d) : Math.round(d * 10);
              })()}
              /10
            </Badge>
            {question.otherGrade && (
              <Badge bg={C.bg} color={C.text}>
                {question.otherGrade.higher
                  ? tx.higherGrade(question.otherGrade.number)
                  : tx.lowerGrade(question.otherGrade.number)}
              </Badge>
            )}
            {!isFb && (
              <span
                style={{
                  marginLeft: 'auto',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  fontSize: fs(16),
                  fontWeight: 700,
                  padding: '4px 10px',
                  borderRadius: 8,
                  background: timeLeft < 10 ? C.redLight : timeLeft < 20 ? C.amberLight : C.bg,
                  color: timeLeft < 10 ? C.red : timeLeft < 20 ? C.amber : C.text,
                  border: `1.5px solid ${timeLeft < 10 ? C.red : timeLeft < 20 ? C.amber : C.border}`,
                  transition: 'all 0.3s ease',
                }}
              >
                <Timer size={16} aria-hidden /> {timeLeft}s
              </span>
            )}
          </div>

          <div
            style={{
              fontSize: bp.isMobile ? fs(17) : fs(19),
              color: C.text,
              lineHeight: 1.75,
              marginBottom: 16,
            }}
          >
            <MathText text={question.text} />
          </div>

          {question.chartType && question.chartData != null && (
            <QuestionChart chartType={question.chartType} chartData={question.chartData} />
          )}

          {question.illustrationUrl && (
            <div style={{ marginBottom: 16, textAlign: 'center' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={question.illustrationUrl}
                alt="illustration"
                style={{
                  maxWidth: '100%',
                  borderRadius: 8,
                  border: `1px solid ${C.border}`,
                }}
              />
            </div>
          )}

          {question.questionType === 'multiple_choice' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: bp.isMobile ? '1fr' : '1fr 1fr',
                gap: bp.isMobile ? 8 : 9,
                marginBottom: 12,
              }}
            >
              {question.options.map((opt, i) => {
                const isCorrectIdx =
                  isFb && !!feedback && mcOptionMatches(opt, i, feedback.correctAnswer, question.options);
                let bg = C.surface;
                let border = `1px solid ${C.border}`;
                let clr: string = C.text;
                if (isSubmitting && selectedMc === i) {
                  bg = C.amberLight;
                  border = `1.5px solid ${C.amber}`;
                  clr = C.amber;
                } else if (isFb) {
                  if (isCorrectIdx) {
                    bg = C.greenLight;
                    border = `1.5px solid ${C.green}`;
                    clr = C.green;
                  } else if (i === selectedMc) {
                    bg = C.redLight;
                    border = `1.5px solid ${C.red}`;
                    clr = C.red;
                  }
                } else if (selectedMc === i) {
                  bg = C.brandLight;
                  border = `1.5px solid ${C.brand}`;
                  clr = C.brand;
                }
                const dBg =
                  isSubmitting && selectedMc === i
                    ? C.amber
                    : isFb && isCorrectIdx
                    ? C.green
                    : !isFb && !isSubmitting && selectedMc === i
                    ? C.brand
                    : 'transparent';
                const dBd =
                  isSubmitting && selectedMc === i
                    ? `2px solid ${C.amber}`
                    : isFb && isCorrectIdx
                    ? `2px solid ${C.green}`
                    : !isFb && selectedMc === i
                    ? `2px solid ${C.brand}`
                    : `1.5px solid ${C.borderMid}`;
                return (
                  <button
                    key={i}
                    disabled={isFb || isSubmitting}
                    onClick={() => setSelectedMc(i)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 9,
                      padding: bp.isMobile ? '13px 14px' : '14px 16px',
                      border,
                      borderRadius: 9,
                      background: bg,
                      color: clr,
                      cursor: isFb ? 'default' : 'pointer',
                      fontFamily: 'inherit',
                      fontSize: bp.isMobile ? fs(16) : fs(17),
                      textAlign: 'left',
                      fontWeight: 500,
                      minHeight: bp.isMobile ? 56 : 52,
                    }}
                  >
                    <span
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        flexShrink: 0,
                        border: dBd,
                        background: dBg,
                        color: dBg !== 'transparent' ? '#fff' : C.textSub,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 13,
                        fontWeight: 800,
                      }}
                    >
                      {String.fromCharCode(65 + i)}
                    </span>
                    <MathText text={opt} />
                  </button>
                );
              })}
            </div>
          )}

          {question.questionType === 'true_false' && (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: bp.isMobile ? 10 : 12,
                marginBottom: 12,
              }}
            >
              {(['true', 'false'] as const).map((val) => {
                const correctVal = (feedback?.correctAnswer ?? '').toLowerCase();
                let bg = C.surface;
                let border = `1px solid ${C.border}`;
                let clr: string = C.text;
                if (isSubmitting && selectedTf === val) {
                  bg = C.amberLight;
                  border = `1.5px solid ${C.amber}`;
                  clr = C.amber;
                } else if (isFb) {
                  if (val === correctVal) {
                    bg = C.greenLight;
                    border = `1.5px solid ${C.green}`;
                    clr = C.green;
                  } else if (selectedTf === val) {
                    bg = C.redLight;
                    border = `1.5px solid ${C.red}`;
                    clr = C.red;
                  }
                } else if (selectedTf === val) {
                  bg = val === 'true' ? C.greenLight : C.redLight;
                  border = `1.5px solid ${val === 'true' ? C.green : C.red}`;
                  clr = val === 'true' ? C.green : C.red;
                }
                return (
                  <button
                    key={val}
                    disabled={isFb || isSubmitting}
                    onClick={() => setSelectedTf(val)}
                    style={{
                      padding: bp.isMobile ? '18px' : '20px',
                      border,
                      borderRadius: 10,
                      background: bg,
                      color: clr,
                      fontFamily: 'inherit',
                      fontSize: bp.isMobile ? fs(18) : fs(20),
                      fontWeight: 800,
                      cursor: isFb ? 'default' : 'pointer',
                      minHeight: bp.isMobile ? 66 : 72,
                    }}
                  >
                    {val === 'true' ? t.trueLabel : t.falseLabel}
                  </button>
                );
              })}
            </div>
          )}

          {question.questionType === 'short_answer' && (
            <div style={{ marginBottom: 12 }}>
              <input
                value={shortAns}
                onChange={(e) => {
                  if (!question.numericEntry) setShortAns(e.target.value);
                }}
                readOnly={!!question.numericEntry}
                inputMode={question.numericEntry ? 'none' : 'text'}
                disabled={isFb}
                  placeholder={t.typePlaceholder}
                  style={{
                    width: '100%',
                    padding: '14px 16px',
                    border: `1px solid ${C.border}`,
                    borderRadius: 9,
                    fontFamily: 'inherit',
                    fontSize: fs(17),
                  color: C.text,
                  background: isFb ? C.bg : C.surface,
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
              {question.numericEntry && !isFb && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 8,
                    marginTop: 10,
                  }}
                >
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '-', '0', '.'].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (key === '-' && shortAns.includes('-')) return;
                        if (key === '.' && (shortAns.includes('.') || shortAns.includes(','))) return;
                        setShortAns((v) => (key === '-' ? (v.startsWith('-') ? v : `-${v}`) : v + key));
                      }}
                      style={{
                        padding: '14px 0',
                        borderRadius: 10,
                        border: `1px solid ${C.border}`,
                        background: C.bg,
                        color: C.text,
                        fontSize: fs(18),
                        fontWeight: 700,
                        fontFamily: 'inherit',
                        cursor: 'pointer',
                      }}
                    >
                      {key}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShortAns((v) => v.slice(0, -1))}
                    style={{
                      gridColumn: '1 / -1',
                      padding: '12px 0',
                      borderRadius: 10,
                      border: `1px solid ${C.border}`,
                      background: C.bg,
                      color: C.textSub,
                      fontSize: fs(15),
                      fontWeight: 700,
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                    }}
                  >
                    ⌫
                  </button>
                </div>
              )}
              {isFb && !isOk && feedback && (
                <div
                  style={{ marginTop: 6, fontSize: fs(16), color: C.green }}
                >
                  ✓ {t.correctAnswer}: <strong>{feedback.correctAnswer}</strong>
                </div>
              )}
            </div>
          )}

          {isFb && feedback && (
            <div
              style={{
                background: C.bg,
                borderRadius: 10,
                marginBottom: 12,
                overflow: 'hidden',
              }}
            >
              <button
                onClick={() => setShowExplanation((v) => !v)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '13px 15px',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                <span style={{ fontSize: fs(16), fontWeight: 700, color: C.text }}>
                  {t.explanation}
                </span>
                <ChevronDown
                  size={16}
                  color={C.textSub}
                  aria-hidden
                  style={{ transition: 'transform .2s', transform: showExplanation ? 'rotate(180deg)' : 'none' }}
                />
              </button>
              {showExplanation && (
                <div style={{ padding: '0 15px 13px' }}>
                  <div
                    style={{ fontSize: fs(16), color: C.textSub, lineHeight: 1.75 }}
                  >
                    <MathText text={feedback.explanation || '—'} />
                  </div>
                  {hintsList.length > 0 && (
                    <button
                      onClick={() => setShowHints((h) => !h)}
                      style={{
                        marginTop: 6,
                        background: 'none',
                        border: 'none',
                        color: C.brand,
                        fontSize: fs(15),
                        cursor: 'pointer',
                        fontFamily: 'inherit',
                      }}
                    >
                      {showHints ? t.hintsHide : t.hintsShow}
                    </button>
                  )}
                  {showHints && (
                    <ul style={{ marginTop: 5, paddingLeft: 16 }}>
                      {hintsList.map((h, i) => (
                        <li
                          key={i}
                          style={{
                            fontSize: fs(15),
                            color: C.textSub,
                            lineHeight: 1.7,
                          }}
                        >
                          <MathText text={h} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              alignItems: 'center',
            }}
          >
            {isFb ? (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                {similarOffer && !question.similar && (
                  <Btn onClick={takeSimilar} ghost>
                    {t.similarQuestion}
                  </Btn>
                )}
                <Btn
                  onClick={handleNext}
                  disabled={isFetchingNext}
                  style={{ opacity: isFetchingNext ? 0.75 : 1, transition: 'opacity 0.15s' }}
                >
                  {isFetchingNext ? '...' : t.nextQuestion}
                </Btn>
              </div>
            ) : (
              <Btn
                onClick={() => submitAnswer()}
                disabled={!canSubmit || isSubmitting}
                style={{ transition: 'opacity 0.2s' }}
              >
                {isSubmitting ? '...' : t.submitAnswer}
              </Btn>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
