'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { CATEGORIES, generatePairs, calculateScores } from '@/lib/pairwise';
/** Format NZD — e.g. $45.0M or $3.5M */
function formatNZD(amount) {
  if (amount >= 1_000_000) return `$${(amount / 1_000_000).toFixed(1)}M`;
  if (amount >= 1_000)     return `$${(amount / 1_000).toFixed(0)}k`;
  return `$${amount}`;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** SHA-256 hex of a string (browser SubtleCrypto). */
async function sha256(text) {
  const buf = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(text)
  );
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Default allocation: first 4 cats get 13%, last 4 get 12% → total 100. */
function defaultAlloc() {
  return Object.fromEntries(CATEGORIES.map((cat, i) => [cat, i < 4 ? 13 : 12]));
}

const NUM_COMPARISONS = 12;

// ─── Category accent colours (full Tailwind class strings — no dynamic concat) ─
const ACCENT = {
  'Infrastructure':                  { border: 'border-slate-500/50',   text: 'text-slate-300'   },
  'Recreation & Play':               { border: 'border-emerald-500/50', text: 'text-emerald-300' },
  'Arts & Heritage':                 { border: 'border-amber-500/50',   text: 'text-amber-300'   },
  'City Library':                    { border: 'border-blue-500/50',    text: 'text-blue-300'    },
  'Resource Recovery':               { border: 'border-orange-500/50',  text: 'text-orange-300'  },
  'Economic Development':            { border: 'border-rose-500/50',    text: 'text-rose-300'    },
  'Governance':                      { border: 'border-violet-500/50',  text: 'text-violet-300'  },
};

// ─── App root ─────────────────────────────────────────────────────────────────

export default function RatesROI() {
  // Step machine — all navigation lives here.
  const [step, setStep] = useState('landing');
  const [animKey, setAnimKey] = useState(0);

  // Verification
  const [sessionToken, setSessionToken] = useState('');

  // Method choice
  const [method, setMethod] = useState('');

  // Comparison level
  const [comparisonLevel, setComparisonLevel] = useState('');
  const [options, setOptions] = useState([]);

  // Pairwise (stable across renders — initialized once)
  const pairs = useMemo(() => options.length > 0 ? generatePairs(options, NUM_COMPARISONS) : [], [options]);

  // Fetch budget data for subcategories
  const [budgetData, setBudgetData] = useState(null);
  useEffect(() => {
    async function fetchBudget() {
      try {
        const res = await fetch('/api/budget');
        if (res.ok) {
          const data = await res.json();
          setBudgetData(data);
        }
      } catch (error) {
        console.error('Failed to fetch budget data:', error);
      }
    }
    fetchBudget();
  }, []);

  // Allocation
  const [alloc, setAlloc] = useState(defaultAlloc);

  // Results
  const [myResults, setMyResults] = useState(null);
  const [results, setResults] = useState(null);
  const [individuals, setIndividuals] = useState([]);
  const [responseCount, setResponseCount] = useState(0);

  function goTo(nextStep) {
    setAnimKey((k) => k + 1);
    setStep(nextStep);
  }

  const shared = {
    goTo,
    sessionToken,
    setSessionToken,
    method,
    setMethod,
    comparisonLevel,
    setComparisonLevel,
    options,
    setOptions,
    pairs,
    alloc,
    setAlloc,
    myResults,
    setMyResults,
    results,
    setResults,
    individuals,
    setIndividuals,
    responseCount,
    setResponseCount,
    budgetData,
  };

  const pages = {
    landing:  LandingStep,
    verify:   VerifyStep,
    choose:   ChooseStep,
    pairwise: PairwiseStep,
    allocate: AllocateStep,
    myResults: MyResultsStep,
    results:  ResultsStep,
    budget:   BudgetStep,
  };

  const Page = pages[step] ?? LandingStep;

  return (
    <main className="min-h-dvh">
      <div key={animKey} className="anim-page">
        <Page {...shared} />
      </div>
    </main>
  );
}

// ─── Step 1: Landing ──────────────────────────────────────────────────────────

function LandingStep({ goTo }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-16 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-400">
        Rates ROI · Palmerston North
      </p>

      <h1 className="mt-5 max-w-[14ch] text-5xl font-black leading-[1.08] tracking-tight sm:text-6xl md:text-7xl">
        Tell your council where rates should go.
      </h1>

      <p className="mt-6 max-w-[42ch] text-lg text-slate-300 sm:text-xl">
        Your anonymous signal. Their direction.
        <br />
        Ratepayers shape spending priorities — collectively.
      </p>

      <button
        onClick={() => goTo('verify')}
        className="mt-10 rounded-2xl bg-violet-600 px-10 py-4 text-lg font-bold text-white shadow-lg shadow-violet-900/50 transition hover:bg-violet-500 hover:shadow-violet-800/60 active:scale-[0.97]"
      >
        Have Your Say →
      </button>

      <p className="mt-4 text-sm text-slate-500">
        Free · Anonymous · Takes 2 minutes
      </p>

      <button
        onClick={() => goTo('budget')}
        className="mt-10 text-sm text-slate-500 underline underline-offset-4 transition hover:text-slate-300"
      >
        See how rates are currently spent →
      </button>
    </div>
  );
}

// ─── Step 2: Verify ───────────────────────────────────────────────────────────

function VerifyStep({ goTo, setSessionToken }) {
  const [ratesNumber, setRatesNumber] = useState('');
  const [email, setEmail]             = useState('');
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState('');

  const emailValid   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  const ratesValid   = ratesNumber.trim().length >= 4;
  const canSubmit    = emailValid && ratesValid;

  async function handleVerify(e) {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError('');

    try {
      // Hash rates number + email together — deterministic, anonymous token.
      const token = await sha256(ratesNumber.trim().toLowerCase() + '|' + email.trim().toLowerCase());
      setSessionToken(token);
      goTo('choose');
    } catch {
      setError('Something went wrong — please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-16">
      <div className="w-full max-w-md">
        <button
          onClick={() => goTo('landing')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-400">
          Step 1 of 4
        </p>

        <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
          Confirm you&apos;re a ratepayer
        </h2>

        <p className="mt-3 text-slate-400">
          Enter your PNCC rates number and email. We hash them together into an
          anonymous token — your personal details are never stored or sent to
          our server.
        </p>

        <form onSubmit={handleVerify} className="mt-8 space-y-5">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-300">
              Rates assessment number
            </span>
            <input
              type="text"
              inputMode="numeric"
              placeholder="e.g. 1234567"
              value={ratesNumber}
              onChange={(e) => setRatesNumber(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder-slate-600 transition focus:border-violet-500/60 focus:bg-white/8 focus:outline-none"
              required
            />
            <span className="mt-1.5 block text-xs text-slate-500">
              Found on your PNCC rates notice
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-300">
              Email address
            </span>
            <input
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder-slate-600 transition focus:border-violet-500/60 focus:bg-white/8 focus:outline-none"
              required
            />
          </label>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <button
            type="submit"
            disabled={!canSubmit || loading}
            className="w-full rounded-xl bg-violet-600 py-3.5 font-bold text-white shadow-lg shadow-violet-900/40 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? 'Verifying…' : 'Confirm & Continue →'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-600">
          Your rates number and email are hashed in your browser.
          We receive only an anonymous token — never your personal details.
        </p>
      </div>
    </div>
  );
}

// ─── Step 3: Choose method ────────────────────────────────────────────────────

function ChooseStep({ goTo, setMethod, setComparisonLevel, setOptions, budgetData }) {
  function pick(m) {
    setMethod(m);
    if (m === 'pairwise') {
      setComparisonLevel('categories');
      if (budgetData) setOptions(budgetData.categories.map(cat => cat.name));
      goTo('pairwise');
    } else {
      goTo('allocate');
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-16">
      <div className="w-full max-w-2xl">
        <button
          onClick={() => goTo('verify')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-400">
          Step 2 of 4
        </p>

        <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
          How would you like to have your say?
        </h2>

        <p className="mt-3 text-slate-400">
          Pick the style that suits you — both routes produce the same kind of
          anonymous collective signal.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {/* Quick Compare */}
          <button
            onClick={() => pick('pairwise')}
            className="card group flex flex-col rounded-2xl p-7 text-left transition hover:border-violet-500/40 hover:bg-violet-900/20 active:scale-[0.98]"
          >
            <span className="text-3xl">⚡</span>
            <h3 className="mt-4 text-xl font-black">Quick Compare</h3>
            <p className="mt-2 text-sm text-slate-400">
              We show you two budget categories at a time. Tap the one you think
              deserves more funding. 12 rounds, done.
            </p>
            <span className="mt-5 text-xs font-medium text-violet-400">
              ~2 minutes · Pairwise method
            </span>
          </button>

          {/* Full Allocation */}
          <button
            onClick={() => pick('allocation')}
            className="card group flex flex-col rounded-2xl p-7 text-left transition hover:border-cyan-500/40 hover:bg-cyan-900/20 active:scale-[0.98]"
          >
            <span className="text-3xl">📊</span>
            <h3 className="mt-4 text-xl font-black">Full Allocation</h3>
            <p className="mt-2 text-sm text-slate-400">
              Set the exact percentage you think each category deserves. Total
              must add up to 100%.
            </p>
            <span className="mt-5 text-xs font-medium text-cyan-400">
              ~3 minutes · Budget slider method
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Step 3b: Choose comparison level ──────────────────────────────────────────

function CategoryLevelStep({ goTo, setComparisonLevel, setOptions, budgetData }) {
  function pick(level) {
    setComparisonLevel(level);
    if (level === 'categories' && budgetData) {
      setOptions(budgetData.categories.map(cat => cat.name));
      goTo('pairwise');
    } else if (level === 'subcategories') {
      goTo('chooseCategory');
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-16">
      <div className="w-full max-w-2xl">
        <button
          onClick={() => goTo('choose')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-400">
          Step 3 of 4
        </p>

        <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
          What level of detail?
        </h2>

        <p className="mt-3 text-slate-400">
          Choose whether to compare broad budget categories or dive deeper into specific sub-areas.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {/* Big Categories */}
          <button
            onClick={() => pick('categories')}
            className="card group flex flex-col rounded-2xl p-7 text-left transition hover:border-violet-500/40 hover:bg-violet-900/20 active:scale-[0.98]"
          >
            <span className="text-3xl">🏛️</span>
            <h3 className="mt-4 text-xl font-black">Big Categories</h3>
            <p className="mt-2 text-sm text-slate-400">
              Compare the main budget areas like Roads, Parks, Libraries, etc. Get a high-level view of community priorities.
            </p>
            <span className="mt-5 text-xs font-medium text-violet-400">
              7 options · Broad overview
            </span>
          </button>

          {/* Subcategories */}
          <button
            onClick={() => pick('subcategories')}
            className="card group flex flex-col rounded-2xl p-7 text-left transition hover:border-cyan-500/40 hover:bg-cyan-900/20 active:scale-[0.98]"
          >
            <span className="text-3xl">🔍</span>
            <h3 className="mt-4 text-xl font-black">Subcategories</h3>
            <p className="mt-2 text-sm text-slate-400">
              Choose a budget category and compare its specific spending areas. Get detailed insights within one area.
            </p>
            <span className="mt-5 text-xs font-medium text-cyan-400">
              3-7 options per category · Focused detail
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Step 3c: Choose which category to drill into ──────────────────────────────

function ChooseCategoryStep({ goTo, setOptions, budgetData }) {
  function pickCategory(category) {
    const subs = category.items.map(item => item.name);
    setOptions(subs);
    goTo('pairwise');
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-5 py-16">
      <div className="w-full max-w-4xl">
        <button
          onClick={() => goTo('categoryLevel')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-400">
          Step 3 of 4
        </p>

        <h2 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
          Which category to explore?
        </h2>

        <p className="mt-3 text-slate-400">
          Choose a budget category to dive deeper into its specific spending areas.
        </p>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {budgetData?.categories.map((category) => {
            const accent = ACCENT[category.name] || { border: 'border-slate-500/50' };
            return (
              <button
                key={category.id}
                onClick={() => pickCategory(category)}
                className={`card group flex flex-col rounded-2xl p-6 text-left transition hover:bg-white/5 active:scale-[0.98] ${accent.border}`}
              >
                <h3 className="text-lg font-black">{category.name}</h3>
                <p className="mt-2 text-sm text-slate-400">
                  {category.items.length} sub-areas · {formatNZD(category.totalAmount)}
                </p>
                <span className="mt-4 text-xs font-medium text-violet-400">
                  Compare {category.items.length} options
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── Step 4a: Pairwise ────────────────────────────────────────────────────────

function PairwiseStep({ goTo, sessionToken, pairs, options, comparisonLevel, setMyResults }) {
  const [index, setIndex]       = useState(0);
  const [choices, setChoices]   = useState([]);
  const [cardKey, setCardKey]   = useState(0);   // triggers card re-animation
  const [chosen, setChosen]     = useState(null); // brief highlight before advancing
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]       = useState('');
  const [showNotes, setShowNotes] = useState(false);
  const [notes, setNotes]       = useState('');
  const [pendingChoices, setPendingChoices] = useState(null);

  const progress  = index / pairs.length;
  const done      = index >= pairs.length;
  const [a, b]    = done ? [0, 1] : pairs[index];

  function handleChoice(side) {
    if (chosen !== null || done) return;

    setChosen(side);

    setTimeout(() => {
      const next = [...choices, side];
      setChoices(next);
      setChosen(null);

      if (next.length < pairs.length) {
        setCardKey((k) => k + 1);
        setIndex((i) => i + 1);
      } else {
        // All done — show notes before submitting
        setIndex(pairs.length);
        setPendingChoices(next);
        setShowNotes(true);
      }
    }, 380);
  }

  async function submit(finalChoices) {
    setSubmitting(true);
    setError('');

    const scored = calculateScores(options, pairs, finalChoices);
    const scores = Object.fromEntries(scored.map(({ name, score }) => [name, score]));

    try {
      const res = await fetch('/api/submit-vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionToken, method: 'pairwise', scores, notes }),
      });
      if (!res.ok) throw new Error('Server error');
      setMyResults(scored);
      goTo('myResults');
    } catch {
      setError('Failed to submit — please try again.');
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col px-5 py-10">
      <div className="mx-auto w-full max-w-lg mb-6">
        <button
          onClick={() => goTo('choose')}
          className="mb-6 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-400">
          Step 4 of 4
        </p>
      </div>

      {/* Progress bar */}
      <div className="mx-auto w-full max-w-lg">
        <div className="flex items-center justify-between text-sm text-slate-500">
          <span>{Math.min(index + 1, pairs.length)} of {pairs.length}</span>
          <span className="font-medium text-slate-300">Which deserves more funding?</span>
          <span>{Math.round(progress * 100)}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
          <div
            className="h-full rounded-full bg-violet-500 transition-all duration-500"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>

      {/* Cards */}
      {showNotes ? (
        <div className="mx-auto mt-10 w-full max-w-lg">
          <h2 className="text-2xl font-black tracking-tight">Add Your Thoughts</h2>
          <p className="mt-2 text-slate-400">
            Explain in detail how rates could be better spent.
          </p>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Share your ideas…"
            rows={6}
            className="mt-5 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white placeholder-slate-600 transition focus:border-violet-500/60 focus:bg-white/8 focus:outline-none resize-none"
          />
          {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
          <div className="mt-5 flex gap-3">
            <button
              onClick={() => { setShowNotes(false); submit(pendingChoices); }}
              disabled={submitting}
              className="flex-1 rounded-xl bg-slate-700 py-3 font-semibold text-slate-300 transition hover:bg-slate-600 disabled:opacity-40"
            >
              Skip
            </button>
            <button
              onClick={() => { setShowNotes(false); submit(pendingChoices); }}
              disabled={submitting}
              className="flex-1 rounded-xl bg-violet-600 py-3 font-bold text-white shadow-lg shadow-violet-900/40 transition hover:bg-violet-500 disabled:opacity-40"
            >
              {submitting ? 'Submitting…' : 'Submit →'}
            </button>
          </div>
        </div>
      ) : done ? (
        <div className="flex flex-1 items-center justify-center">
          {submitting ? (
            <div className="text-center">
              <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
              <p className="text-slate-400">Submitting your vote…</p>
            </div>
          ) : (
            error && (
              <div className="text-center">
                <p className="text-red-400">{error}</p>
                <button
                  onClick={() => submit(choices)}
                  className="mt-4 rounded-xl bg-violet-600 px-6 py-3 font-bold text-white hover:bg-violet-500"
                >
                  Retry
                </button>
              </div>
            )
          )}
        </div>
      ) : (
        <div key={cardKey} className="anim-cards-in mx-auto mt-10 flex w-full max-w-lg flex-col gap-4 sm:flex-row">
          {[a, b].map((catIdx, side) => {
            const name    = options[catIdx];
            const accent  = ACCENT[name] || { border: 'border-slate-500/50', text: 'text-slate-300' };
            const isChosen = chosen === side;

            return (
              <button
                key={catIdx}
                onClick={() => handleChoice(side)}
                disabled={chosen !== null}
                className={[
                  'card flex flex-1 flex-col items-center justify-center rounded-2xl border-2 px-6 py-14 text-center transition',
                  accent.border,
                  isChosen
                    ? 'scale-[1.03] border-violet-400 bg-violet-900/40 shadow-lg shadow-violet-900/50'
                    : 'hover:scale-[1.015] hover:bg-white/5 active:scale-[0.98]',
                ].join(' ')}
              >
                <span className={`text-sm font-semibold uppercase tracking-widest ${accent.text}`}>
                  Fund more
                </span>
                <h3 className="mt-3 text-2xl font-black leading-tight sm:text-3xl">{name}</h3>
                {isChosen && (
                  <span className="mt-4 text-2xl anim-fade-in">✓</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <p className="mt-6 text-center text-xs text-slate-600">
        Tap the category you think Palmerston North should invest in more
      </p>
    </div>
  );
}

// ─── Step 4b: Allocate ────────────────────────────────────────────────────────

function AllocateStep({ goTo, sessionToken, alloc, setAlloc, setMyResults }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]           = useState('');

  const total = Object.values(alloc).reduce((s, v) => s + v, 0);
  const balanced = total === 100;

  function handleSlider(cat, value) {
    setAlloc((prev) => ({ ...prev, [cat]: Number(value) }));
  }

  async function handleSubmit() {
    if (!balanced || submitting) return;
    setSubmitting(true);
    setError('');

    const myScores = CATEGORIES.map((name) => ({
      name,
      score: Math.round(Number(alloc[name] ?? 0)),
    })).sort((a, b) => b.score - a.score);

    try {
      const res = await fetch('/api/submit-vote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionToken, method: 'allocation', scores: alloc }),
      });
      if (!res.ok) throw new Error('Server error');
      setMyResults(myScores);
      goTo('myResults');
    } catch {
      setError('Failed to submit — please try again.');
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto min-h-dvh w-full max-w-lg px-5 py-12">
      <button
        onClick={() => goTo('choose')}
        className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
      >
        ← Back
      </button>

      <h2 className="text-3xl font-black tracking-tight">
        Set your ideal budget allocation
      </h2>
      <p className="mt-2 text-slate-400">
        Drag each slider. Total must equal 100%.
      </p>

      <div className="mt-8 space-y-6">
        {CATEGORIES.map((cat) => {
          const accent = ACCENT[cat];
          const val    = alloc[cat] ?? 0;
          return (
            <div key={cat}>
              <div className="mb-1.5 flex items-center justify-between">
                <span className={`text-sm font-semibold ${accent.text}`}>{cat}</span>
                <span className="tabular-nums text-sm font-bold text-white">{val}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={val}
                onChange={(e) => handleSlider(cat, e.target.value)}
                className="w-full accent-violet-500"
              />
            </div>
          );
        })}
      </div>

      {/* Running total */}
      <div
        className={[
          'mt-8 flex items-center justify-between rounded-xl px-5 py-4 text-sm font-bold transition',
          balanced
            ? 'bg-emerald-900/30 text-emerald-300'
            : total > 100
              ? 'bg-red-900/30 text-red-300'
              : 'bg-slate-800/60 text-slate-300',
        ].join(' ')}
      >
        <span>Total</span>
        <span className="tabular-nums text-lg">{total}%</span>
      </div>

      {!balanced && (
        <p className="mt-2 text-center text-xs text-slate-500">
          {total > 100
            ? `Reduce by ${total - 100}% to continue`
            : `Add ${100 - total}% more to continue`}
        </p>
      )}

      {error && <p className="mt-3 text-center text-sm text-red-400">{error}</p>}

      <button
        onClick={handleSubmit}
        disabled={!balanced || submitting}
        className="mt-6 w-full rounded-xl bg-violet-600 py-4 font-bold text-white shadow-lg shadow-violet-900/40 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {submitting ? 'Submitting…' : 'Submit My Allocation →'}
      </button>
    </div>
  );
}

// ─── Step 5: My Results ───────────────────────────────────────────────────────

function MyResultsStep({ goTo, myResults }) {
  if (!myResults || myResults.length === 0) {
    return (
      <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-14">
        <button
          onClick={() => goTo('choose')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back
        </button>
        <h2 className="text-3xl font-black tracking-tight">No personal result yet</h2>
        <p className="mt-3 text-slate-400">Complete a vote first to see your anonymous profile.</p>
      </div>
    );
  }

  const maxScore = Math.max(...myResults.map((r) => r.score), 1);

  return (
    <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-400">
        Your anonymous result
      </p>

      <h2 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
        Here&apos;s your budget preference profile.
      </h2>

      <div className="mt-10 space-y-5">
        {myResults.map(({ name, score }, i) => {
          const accent = ACCENT[name] ?? { border: 'border-slate-500/50', text: 'text-slate-300' };
          const pct = Math.round((score / maxScore) * 100);
          return (
            <div key={name} className="anim-fade-in" style={{ animationDelay: `${i * 55}ms` }}>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-5 text-center text-xs font-bold text-slate-500">{i + 1}</span>
                  <span className={`text-sm font-semibold ${accent.text}`}>{name}</span>
                </div>
                <span className="tabular-nums text-sm font-bold text-white">{score}%</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/8">
                <div
                  className="bar-grow h-full rounded-full bg-linear-to-r from-cyan-500 to-blue-400"
                  style={{ width: `${pct}%`, animationDelay: `${i * 55}ms` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <button
        onClick={() => goTo('results')}
        className="mt-10 w-full rounded-xl bg-violet-600 py-4 font-bold text-white shadow-lg shadow-violet-900/40 transition hover:bg-violet-500"
      >
        See Community Map →
      </button>
    </div>
  );
}

function mapDotClass(category) {
  const classes = {
    'Roads & Transport': 'bg-slate-300',
    'Parks & Reserves': 'bg-emerald-300',
    Libraries: 'bg-blue-300',
    'Water & Waste': 'bg-orange-300',
    'Community Services': 'bg-amber-300',
    'Economic Development': 'bg-rose-300',
    'Public Safety': 'bg-violet-300',
    Environment: 'bg-lime-300',
  };
  return classes[category] ?? 'bg-slate-400';
}

// ─── Step 6: Community Results ───────────────────────────────────────────────

function ResultsStep({ goTo, setResults, setResponseCount, setIndividuals, results, responseCount, individuals }) {
  const [loading, setLoading] = useState(!results || individuals.length === 0);
  const [error, setError]     = useState('');
  const chartRef              = useRef(null);

  useEffect(() => {
    if (results && individuals.length > 0) return; // already fetched this session
    fetch('/api/results')
      .then((r) => r.json())
      .then((data) => {
        setResults(data.results ?? []);
        setResponseCount(data.count ?? 0);
        setIndividuals(data.individuals ?? []);
        setLoading(false);
      })
      .catch(() => {
        setError('Could not load results.');
        setLoading(false);
      });
  }, [results, individuals.length, setIndividuals, setResults, setResponseCount]);

  const maxScore = results ? Math.max(...results.map((r) => r.score), 1) : 1;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-14">
      <button
        onClick={() => goTo('myResults')}
        className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
      >
        ← Back to your result
      </button>

      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-400">
        Community map
      </p>

      <h2 className="mt-3 text-3xl font-black leading-tight tracking-tight sm:text-4xl">
        Anonymous individual signals,
        <br />
        all in one view.
      </h2>

      {loading && (
        <div className="mt-16 flex justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
        </div>
      )}

      {error && (
        <p className="mt-10 text-center text-red-400">{error}</p>
      )}

      {results && !loading && (
        <>
          <div className="mt-10 rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-black tracking-tight">Preference Map</h3>
              <span className="text-xs text-slate-400">1 dot = 1 anonymous voter</span>
            </div>

            <div className="grid grid-cols-12 gap-2 sm:grid-cols-16">
              {individuals.map((person, i) => (
                <div
                  key={`${person.topCategory ?? 'none'}-${i}`}
                  title={person.topCategory ? `Top: ${person.topCategory} (${person.topScore}%)` : 'No score'}
                  className={`h-2.5 w-2.5 rounded-full ${mapDotClass(person.topCategory)}`}
                />
              ))}
            </div>
          </div>

          <div ref={chartRef} className="mt-10 space-y-5">
            {results.map(({ name, score }, i) => {
              const accent = ACCENT[name] ?? { border: 'border-slate-500/50', text: 'text-slate-300' };
              const pct    = Math.round((score / maxScore) * 100);
              return (
                <div key={name} className="anim-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
                  <div className="mb-1.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-center text-xs font-bold text-slate-500">
                        {i + 1}
                      </span>
                      <span className={`text-sm font-semibold ${accent.text}`}>{name}</span>
                    </div>
                    <span className="tabular-nums text-sm font-bold text-white">{score}%</span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/8">
                    <div
                      className="bar-grow h-full rounded-full bg-linear-to-r from-violet-600 to-violet-400"
                      style={{
                        width: `${pct}%`,
                        animationDelay: `${i * 60}ms`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-10 text-center text-sm text-slate-500">
            Based on{' '}
            <span className="font-semibold text-slate-300">{responseCount}</span>{' '}
            anonymous{' '}
            {responseCount === 1 ? 'response' : 'responses'} from Palmerston North ratepayers
          </p>

          <ShareBlock chartRef={chartRef} responseCount={responseCount} />
        </>
      )}
    </div>
  );
}

// ─── Share Block ──────────────────────────────────────────────────────────────

const SHARE_PLATFORMS = [
  {
    label: 'Facebook',
    color: 'hover:bg-[#1877F2]/20 hover:border-[#1877F2]/50 hover:text-[#1877F2]',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
        <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/>
      </svg>
    ),
    getHref: (encUrl, text) => `https://www.facebook.com/sharer/sharer.php?u=${encUrl}`,
  },
  {
    label: 'X',
    color: 'hover:bg-white/10 hover:border-white/30 hover:text-white',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.737-8.835L1.254 2.25H8.08l4.253 5.622 5.91-5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
      </svg>
    ),
    getHref: (encUrl, text) => `https://twitter.com/intent/tweet?text=${text}&url=${encUrl}`,
  },
  {
    label: 'LinkedIn',
    color: 'hover:bg-[#0A66C2]/20 hover:border-[#0A66C2]/50 hover:text-[#0A66C2]',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
      </svg>
    ),
    getHref: (encUrl, text) => `https://www.linkedin.com/sharing/share-offsite/?url=${encUrl}`,
  },
  {
    label: 'Instagram',
    color: 'hover:bg-[#E1306C]/20 hover:border-[#E1306C]/50 hover:text-[#E1306C]',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
      </svg>
    ),
    getHref: null, // image-only platform — download flow
  },
  {
    label: 'TikTok',
    color: 'hover:bg-white/10 hover:border-white/30 hover:text-white',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.76a4.85 4.85 0 01-1.01-.07z"/>
      </svg>
    ),
    getHref: null, // image-only platform — download flow
  },
];

function ShareBlock({ chartRef, responseCount }) {
  const [capturing, setCapturing]   = useState(false);
  const [modal, setModal]           = useState(null); // { dataUrl, blob, platform }

  const url    = typeof window !== 'undefined' ? window.location.origin : 'https://ratesroi.nz';
  const text   = encodeURIComponent('I just told Palmerston North City Council where my rates should go. Have your say too →');
  const encUrl = encodeURIComponent(url);

  async function captureChart() {
    const html2canvas = (await import('html2canvas')).default;
    const canvas = await html2canvas(chartRef.current, {
      backgroundColor: '#0f172a',
      scale: 2,
      useCORS: true,
      logging: false,
    });
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve({ dataUrl: canvas.toDataURL('image/png'), blob }), 'image/png');
    });
  }

  async function handleShare(platform) {
    setCapturing(true);
    try {
      const { dataUrl, blob } = await captureChart();
      const file = new File([blob], 'ratesroi-results.png', { type: 'image/png' });

      // Try native Web Share API with file (mobile)
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: 'My Rates ROI results',
          text: 'I just had my say on Palmerston North rates. Have yours →',
          url,
        });
        setCapturing(false);
        return;
      }

      // Desktop: show modal with screenshot + social link
      setModal({ dataUrl, blob, platform });
    } catch (err) {
      if (err?.name !== 'AbortError') console.error(err);
    }
    setCapturing(false);
  }

  function downloadImage() {
    if (!modal) return;
    const a = document.createElement('a');
    a.href = modal.dataUrl;
    a.download = 'ratesroi-results.png';
    a.click();
  }

  function closeModal() {
    setModal(null);
  }

  return (
    <>
      <div className="mt-8 rounded-2xl border border-white/8 bg-white/4 px-6 py-5">
        <p className="text-center text-sm text-slate-400">
          Share this with your neighbours — the more people who respond, the stronger the signal to council.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          {SHARE_PLATFORMS.map(({ label, color, icon }) => (
            <button
              key={label}
              onClick={() => handleShare(label)}
              disabled={capturing}
              className={`flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-300 transition disabled:opacity-50 ${color}`}
            >
              {capturing ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : icon}
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Screenshot modal */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4 backdrop-blur-sm"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-black">Share your results</h3>
              <button onClick={closeModal} className="text-slate-400 hover:text-white">✕</button>
            </div>

            {/* Preview */}
            <img
              src={modal.dataUrl}
              alt="Your results screenshot"
              className="w-full rounded-xl border border-white/10"
            />

            <div className="mt-4 flex flex-col gap-3">
              <button
                onClick={downloadImage}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-3 font-bold text-white transition hover:bg-violet-500"
              >
                ↓ Save Image
              </button>

              {modal.platform && SHARE_PLATFORMS.find((p) => p.label === modal.platform)?.getHref && (
                <a
                  href={SHARE_PLATFORMS.find((p) => p.label === modal.platform).getHref(encUrl, text)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={closeModal}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-3 text-sm font-semibold text-slate-300 transition hover:bg-white/10"
                >
                  Open {modal.platform} →
                </a>
              )}

              <p className="text-center text-xs text-slate-500">
                Save the image, then attach it to your {modal.platform} post.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ─── Budget Explorer ──────────────────────────────────────────────────────────

const BUDGET_ACCENT = {
  water:      { bar: 'bg-cyan-500',    text: 'text-cyan-300',    border: 'border-cyan-500/40'    },
  transport:  { bar: 'bg-violet-500',  text: 'text-violet-300',  border: 'border-violet-500/40'  },
  parks:      { bar: 'bg-emerald-500', text: 'text-emerald-300', border: 'border-emerald-500/40' },
  community:  { bar: 'bg-amber-500',   text: 'text-amber-300',   border: 'border-amber-500/40'   },
  governance: { bar: 'bg-slate-400',   text: 'text-slate-300',   border: 'border-slate-500/40'   },
  libraries:  { bar: 'bg-blue-500',    text: 'text-blue-300',    border: 'border-blue-500/40'    },
  economic:   { bar: 'bg-rose-500',    text: 'text-rose-300',    border: 'border-rose-500/40'    },
  safety:     { bar: 'bg-orange-500',  text: 'text-orange-300',  border: 'border-orange-500/40'  },
  environment:{ bar: 'bg-green-500',   text: 'text-green-300',   border: 'border-green-500/40'   },
};

function BudgetStep({ goTo }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [selected, setSelected] = useState(null); // category id or 'overview', 'weekly', 'insights', etc.
  const [view, setView] = useState('overview'); // 'overview', 'weekly', 'operating', 'capital', 'insights'
  const [showFundingHelp, setShowFundingHelp] = useState(false);

  useEffect(() => {
    fetch('/api/budget')
      .then((r) => {
        if (!r.ok) throw new Error('Failed to load budget data');
        return r.json();
      })
      .then((d) => { setData(d); setLoading(false); })
      .catch(() => { setError('Could not load budget data.'); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
      </div>
    );
  }

  if (error || !data || !data.categories) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-5">
        <p className="text-slate-400">{error || 'No budget data available yet.'}</p>
        <button onClick={() => goTo('landing')} className="text-sm text-violet-400 underline">← Back</button>
      </div>
    );
  }

  const maxAmount = Math.max(...data.categories.map((c) => c.totalAmount));
  const detail    = selected ? data.categories.find((c) => c.id === selected) : null;

  // Main overview view
  if (view === 'overview') {
    return (
      <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-12">
        <button
          onClick={() => goTo('landing')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-400">Where rates go</p>
        <h2 className="mt-3 text-3xl font-black tracking-tight">
          How your {formatNZD(data.totalRates)} goes
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Palmerston North City Council · {data.year}
        </p>

        {/* Quick Stats Cards */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-gradient-to-br from-violet-500/20 to-violet-600/10 p-4 border border-violet-500/20">
            <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">Weekly Average</p>
            <p className="mt-1 text-2xl font-black text-white">${data.weeklyRates?.average || '67.92'}</p>
          </div>
          <div className="rounded-xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 p-4 border border-emerald-500/20">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">Funding Gap</p>
              <button
                type="button"
                aria-expanded={showFundingHelp}
                aria-label="Explain funding gap"
                onClick={() => setShowFundingHelp((prev) => !prev)}
                onMouseEnter={() => setShowFundingHelp(true)}
                onMouseLeave={() => setShowFundingHelp(false)}
                onFocus={() => setShowFundingHelp(true)}
                onBlur={() => setShowFundingHelp(false)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-slate-300 transition hover:bg-white/15 focus:outline-none focus:ring-2 focus:ring-emerald-300"
              >
                ?
              </button>
            </div>
            <p className="mt-1 text-2xl font-black text-white">{formatNZD(data.operatingReality?.gapCoveredByRatesDebt || 160610000)}</p>
            {showFundingHelp && (
              <p className="mt-3 rounded-xl bg-slate-900/90 px-3 py-2 text-xs text-slate-300">
                The funding gap is the amount council still needs after revenue, which rates and debt must cover.
              </p>
            )}
          </div>
        </div>

        {/* Navigation Cards */}
        <div className="mt-6 space-y-3">
          <button
            onClick={() => setView('weekly')}
            className="w-full rounded-2xl border border-cyan-500/40 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 p-5 text-left transition hover:bg-white/5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-cyan-300">Weekly Breakdown</p>
                <p className="mt-0.5 text-xs text-slate-400">How rates affect your wallet</p>
              </div>
              <div className="text-cyan-300">→</div>
            </div>
          </button>

          <button
            onClick={() => setView('operating')}
            className="w-full rounded-2xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 to-orange-500/10 p-5 text-left transition hover:bg-white/5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-amber-300">Operating Reality</p>
                <p className="mt-0.5 text-xs text-slate-400">Revenue vs expenses breakdown</p>
              </div>
              <div className="text-amber-300">→</div>
            </div>
          </button>

          <button
            onClick={() => setView('capital')}
            className="w-full rounded-2xl border border-rose-500/40 bg-gradient-to-r from-rose-500/10 to-pink-500/10 p-5 text-left transition hover:bg-white/5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-rose-300">Capital Investment</p>
                <p className="mt-0.5 text-xs text-slate-400">Future infrastructure spending</p>
              </div>
              <div className="text-rose-300">→</div>
            </div>
          </button>

          <button
            onClick={() => setView('insights')}
            className="w-full rounded-2xl border border-green-500/40 bg-gradient-to-r from-green-500/10 to-emerald-500/10 p-5 text-left transition hover:bg-white/5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-green-300">Key Insights</p>
                <p className="mt-0.5 text-xs text-slate-400">What the numbers really mean</p>
              </div>
              <div className="text-green-300">→</div>
            </div>
          </button>
        </div>

        {/* Categories Overview */}
        <div className="mt-8">
          <p className="text-sm font-semibold text-slate-300 mb-4">Major Categories</p>
          <div className="space-y-3">
            {data.categories.slice(0, 4).map((cat, i) => {
              const accent = BUDGET_ACCENT[cat.id] ?? BUDGET_ACCENT.governance;
              const pct    = Math.round((cat.totalAmount / data.totalRates) * 100);
              const barPct = Math.round((cat.totalAmount / maxAmount) * 100);
              return (
                <button
                  key={cat.id}
                  onClick={() => { setSelected(cat.id); setView('category'); }}
                  className={`card anim-fade-in w-full rounded-2xl border p-5 text-left transition hover:bg-white/5 active:scale-[0.99] ${accent.border}`}
                  style={{ animationDelay: `${i * 40}ms` }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className={`text-sm font-semibold ${accent.text}`}>{cat.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{cat.items.length} budget lines · tap to explore</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular-nums text-sm font-bold text-white">{formatNZD(cat.totalAmount)}</p>
                      <p className="tabular-nums text-xs text-slate-500">{pct}% of rates</p>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                    <div
                      className={`bar-grow h-full rounded-full ${accent.bar}`}
                      style={{ width: `${barPct}%`, animationDelay: `${i * 40}ms` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          onClick={() => goTo('verify')}
          className="mt-10 w-full rounded-xl bg-violet-600 py-3.5 font-bold text-white shadow-lg shadow-violet-900/40 transition hover:bg-violet-500"
        >
          Have Your Say on this spending →
        </button>
      </div>
    );
  }

  // Weekly rates view
  if (view === 'weekly') {
    const weekly = data.weeklyRates;
    if (!weekly) return <div className="p-5 text-slate-400">Weekly data not available</div>;

    return (
      <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-12">
        <button
          onClick={() => setView('overview')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back to overview
        </button>

        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-cyan-400">Weekly Impact</p>
          <h2 className="mt-3 text-4xl font-black tracking-tight">
            ${weekly.average}/week
          </h2>
          <p className="mt-1 text-sm text-slate-500">Average rates per household</p>
        </div>

        <div className="mt-8 space-y-6">
          {/* Core Infrastructure */}
          <div className="rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-cyan-500/10 to-blue-500/5 p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-cyan-300">Core Infrastructure</p>
              <p className="text-sm font-bold text-white">${weekly.categories.coreInfrastructure.total}/week</p>
            </div>
            <p className="text-xs text-slate-400 mb-4">({weekly.categories.coreInfrastructure.percentage}% of rates)</p>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Water</span>
                <span className="font-semibold text-white">${weekly.categories.coreInfrastructure.water}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Wastewater</span>
                <span className="font-semibold text-white">${weekly.categories.coreInfrastructure.wastewater}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Stormwater</span>
                <span className="font-semibold text-white">${weekly.categories.coreInfrastructure.stormwater}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Roading</span>
                <span className="font-semibold text-white">${weekly.categories.coreInfrastructure.roading}</span>
              </div>
            </div>
          </div>

          {/* Community & Lifestyle */}
          <div className="rounded-2xl border border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 to-green-500/5 p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-emerald-300">Community & Lifestyle</p>
              <p className="text-sm font-bold text-white">${weekly.categories.communityLifestyle.total}/week</p>
            </div>
            <p className="text-xs text-slate-400 mb-4">({weekly.categories.communityLifestyle.percentage}% of rates)</p>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Recreation & Play</span>
                <span className="font-semibold text-white">${weekly.categories.communityLifestyle.recreationPlay}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Arts & Heritage</span>
                <span className="font-semibold text-white">${weekly.categories.communityLifestyle.artsHeritage}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">City Library</span>
                <span className="font-semibold text-white">${weekly.categories.communityLifestyle.cityLibrary}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Community Support</span>
                <span className="font-semibold text-white">${weekly.categories.communityLifestyle.communitySupport}</span>
              </div>
            </div>
          </div>

          {/* Economic/Governance */}
          <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-5">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-amber-300">Economic & Governance</p>
              <p className="text-sm font-bold text-white">${weekly.categories.economicGovernance.total}/week</p>
            </div>
            <p className="text-xs text-slate-400 mb-4">({weekly.categories.economicGovernance.percentage}% of rates)</p>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Governance</span>
                <span className="font-semibold text-white">${weekly.categories.economicGovernance.governance}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Economic Development</span>
                <span className="font-semibold text-white">${weekly.categories.economicGovernance.economicDevelopment}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Housing</span>
                <span className="font-semibold text-white">${weekly.categories.economicGovernance.housing}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Operating reality view
  if (view === 'operating') {
    const operating = data.operatingReality;
    if (!operating) return <div className="p-5 text-slate-400">Operating data not available</div>;

    return (
      <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-12">
        <button
          onClick={() => setView('overview')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back to overview
        </button>

        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-400">Operating Reality</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight">
            The Numbers Behind Rates
          </h2>
        </div>

        <div className="mt-8 space-y-6">
          {/* Revenue vs Expenses */}
          <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-5">
            <h3 className="text-lg font-bold text-white mb-4">Council Operations</h3>
            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Total Revenue</span>
                <span className="text-xl font-bold text-green-400">{formatNZD(operating.totalRevenue)}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Total Expenses</span>
                <span className="text-xl font-bold text-red-400">{formatNZD(operating.totalExpenses)}</span>
              </div>
              <div className="border-t border-white/20 pt-3">
                <div className="flex justify-between items-center">
                  <span className="text-slate-300">Net Operating Cost</span>
                  <span className="text-xl font-bold text-red-400">{formatNZD(operating.netOperatingCost)}</span>
                </div>
              </div>
            </div>
            <div className="mt-4 p-3 rounded-lg bg-red-500/20 border border-red-500/40">
              <p className="text-sm text-red-300">
                Only {operating.selfFundedPercentage}% of costs are self-funded. {100 - operating.selfFundedPercentage}% must be covered by rates + debt.
              </p>
            </div>
          </div>

          {/* Rates Requirement */}
          <div className="rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-500/10 to-purple-500/5 p-5">
            <h3 className="text-lg font-bold text-white mb-4">Rates Requirement Build-Up</h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-slate-300">Net operating costs</span>
                <span className="font-semibold text-white">{formatNZD(data.ratesRequirement?.netOperatingCosts || 160610000)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-green-400">Less depreciation</span>
                <span className="font-semibold text-green-400">-{formatNZD(data.ratesRequirement?.adjustments?.lessDepreciation || 49585000)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-green-400">Less reserves</span>
                <span className="font-semibold text-green-400">-{formatNZD(data.ratesRequirement?.adjustments?.lessReserves || 5103000)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-red-400">Add capital renewals</span>
                <span className="font-semibold text-red-400">+{formatNZD(data.ratesRequirement?.adjustments?.addCapitalRenewals || 30835000)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-red-400">Add debt repayment</span>
                <span className="font-semibold text-red-400">+{formatNZD(data.ratesRequirement?.adjustments?.addDebtRepayment || 9142000)}</span>
              </div>
              <div className="border-t border-white/20 pt-2 mt-3">
                <div className="flex justify-between text-lg font-bold">
                  <span className="text-white">Final Rates Requirement</span>
                  <span className="text-violet-300">{formatNZD(data.ratesRequirement?.finalRatesRequirement || 145900000)}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  {data.ratesRequirement?.percentageOfTotalExpenses || 70.2}% of total expenses
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'capital') {
    const capital = data.capitalExpenditure;
    const funding = data.capitalFunding;
    const growthRatio = capital?.breakdown?.growth?.amount
      ? Math.round((capital.breakdown.renewals.amount / capital.breakdown.growth.amount) * 10) / 10
      : null;
    const housingCapitalSpend = data.activitySignals?.find((s) => s.activity === 'Housing')?.capitalSpend || 0;
    if (!capital || !funding) return <div className="p-5 text-slate-400">Capital data not available</div>;

    return (
      <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-12">
        <button
          onClick={() => setView('overview')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back to overview
        </button>

        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-rose-400">Capital Investment</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight">
            {formatNZD(capital.totalCapex)}
          </h2>
          <p className="mt-1 text-sm text-slate-500">Total capital programme</p>
        </div>

        <div className="mt-8 space-y-6">
          <div className="rounded-2xl border border-rose-500/40 bg-gradient-to-br from-rose-500/10 to-pink-500/5 p-5">
            <h3 className="text-lg font-bold text-white mb-4">Capital Breakdown</h3>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-300">Renewals</span>
                  <span className="font-semibold text-white">{formatNZD(capital.breakdown.renewals.amount)} ({capital.breakdown.renewals.percentage}%)</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full">
                  <div className="h-2 bg-blue-500 rounded-full" style={{ width: `${capital.breakdown.renewals.percentage}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-300">New infrastructure</span>
                  <span className="font-semibold text-white">{formatNZD(capital.breakdown.new.amount)} ({capital.breakdown.new.percentage}%)</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full">
                  <div className="h-2 bg-green-500 rounded-full" style={{ width: `${capital.breakdown.new.percentage}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-300">Growth infrastructure</span>
                  <span className="font-semibold text-white">{formatNZD(capital.breakdown.growth.amount)} ({capital.breakdown.growth.percentage}%)</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full">
                  <div className="h-2 bg-purple-500 rounded-full" style={{ width: `${capital.breakdown.growth.percentage}%` }} />
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-500/40 bg-slate-950/70 p-5">
            <h3 className="text-lg font-bold text-white mb-4">Strategic focus</h3>
            <div className="space-y-3 text-sm text-slate-300">
              <p>
                This capital programme is largely defensive: maintenance and renewals dominate, while growth investment is only a small slice of the total.
              </p>
              <p>
                Renewal spending is {growthRatio ? `${growthRatio}×` : 'much'} higher than growth spending.
              </p>
              <p>
                Housing infrastructure is essentially paused, with only {formatNZD(housingCapitalSpend)} allocated to renewals.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-500/40 bg-slate-950/70 p-5">
            <h3 className="text-lg font-bold text-white mb-4">Top infrastructure categories</h3>
            <div className="space-y-3 text-sm text-slate-300">
              {data.sectorAllocations?.map((sector) => (
                <div key={sector.sector} className="rounded-2xl bg-white/5 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{sector.sector}</span>
                    <span>{formatNZD(sector.total)}</span>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-3 text-xs text-slate-400">
                    <div>Renewals: {formatNZD(sector.renewals)}</div>
                    <div>New: {formatNZD(sector.new)}</div>
                    <div>Growth: {formatNZD(sector.growth)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-500/10 to-purple-500/5 p-5">
            <h3 className="text-lg font-bold text-white mb-4">Funding Sources</h3>
            <div className="space-y-3">
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-300">Borrowing</span>
                  <span className="font-semibold text-white">{formatNZD(funding.borrowing.amount)} ({funding.borrowing.percentage}%)</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full">
                  <div className="h-2 bg-red-500 rounded-full" style={{ width: `${funding.borrowing.percentage}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-300">Rates</span>
                  <span className="font-semibold text-white">{formatNZD(funding.rates.amount)} ({funding.rates.percentage}%)</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full">
                  <div className="h-2 bg-blue-500 rounded-full" style={{ width: `${funding.rates.percentage}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-300">External Funding</span>
                  <span className="font-semibold text-white">{formatNZD(funding.externalFunding.total)} ({funding.externalFunding.percentage}%)</span>
                </div>
                <div className="h-2 bg-white/20 rounded-full">
                  <div className="h-2 bg-green-500 rounded-full" style={{ width: `${funding.externalFunding.percentage}%` }} />
                </div>
              </div>
            </div>
            <div className="mt-4 p-3 rounded-lg bg-red-500/20 border border-red-500/40">
              <p className="text-sm text-red-300">
                Debt funds {funding.borrowing.percentage}% of all capital spend
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'insights') {
    const insights = data.keyInsights || [];
    const signals = data.activitySignals || [];

    return (
      <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-12">
        <button
          onClick={() => setView('overview')}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back to overview
        </button>

        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-green-400">Key Insights</p>
          <h2 className="mt-3 text-3xl font-black tracking-tight">
            What the Numbers Mean
          </h2>
        </div>

        <div className="mt-8 space-y-6">
          {insights.map((insight, i) => (
            <div key={i} className="rounded-2xl border border-green-500/40 bg-gradient-to-br from-green-500/10 to-emerald-500/5 p-5">
              <h3 className="text-lg font-bold text-white mb-2">{insight.title}</h3>
              <p className="text-2xl font-black text-green-300 mb-2">{insight.value}</p>
              <p className="text-sm text-slate-300">{insight.description}</p>
            </div>
          ))}

          <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-5">
            <h3 className="text-lg font-bold text-white mb-4">Activity-Level Signals</h3>
            <div className="space-y-4">
              {signals.map((signal, i) => (
                <div key={i} className="border-b border-white/10 pb-4 last:border-b-0 last:pb-0">
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="text-sm font-semibold text-amber-300">{signal.activity}</h4>
                    <div className="text-right">
                      <p className="text-xs text-slate-400">Net Cost</p>
                      <p className="text-sm font-bold text-white">{formatNZD(signal.netCost)}</p>
                    </div>
                  </div>
                  {signal.notes?.map((note, j) => (
                    <p key={j} className="text-xs text-slate-400 mb-1">• {note}</p>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-violet-500/40 bg-gradient-to-br from-violet-500/20 to-purple-500/10 p-5">
            <h3 className="text-lg font-bold text-white mb-4">Bottom Line</h3>
            <div className="grid grid-cols-2 gap-4 text-center">
              <div>
                <p className="text-2xl font-black text-violet-300">{formatNZD(data.totalRates)}</p>
                <p className="text-xs text-slate-400">Rates funding the system</p>
              </div>
              <div>
                <p className="text-2xl font-black text-red-400">{formatNZD(data.operatingReality?.gapCoveredByRatesDebt || 160610000)}</p>
                <p className="text-xs text-slate-400">Funding gap vs revenue</p>
              </div>
              <div>
                <p className="text-2xl font-black text-blue-400">{formatNZD(data.capitalExpenditure?.totalCapex || 97398000)}</p>
                <p className="text-xs text-slate-400">Capital programme</p>
              </div>
              <div>
                <p className="text-2xl font-black text-orange-400">{formatNZD(data.capitalFunding?.borrowing?.amount || 54143000)}</p>
                <p className="text-xs text-slate-400">Funded by debt</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (detail) {
    const accent = BUDGET_ACCENT[detail.id] ?? BUDGET_ACCENT.governance;
    return (
      <div className="mx-auto min-h-dvh w-full max-w-xl px-5 py-12">
        <button
          onClick={() => { setSelected(null); setView('overview'); }}
          className="mb-8 flex items-center gap-1.5 text-sm text-slate-400 transition hover:text-white"
        >
          ← Back to overview
        </button>

        <span className={`text-xs font-semibold uppercase tracking-widest ${accent.text}`}>
          {formatNZD(detail.totalAmount)} / year
        </span>
        <h2 className="mt-2 text-3xl font-black tracking-tight">{detail.name}</h2>
        <p className="mt-4 text-slate-400">{detail.description}</p>

        <div className="mt-8 space-y-4">
          {detail.items.map((item) => {
            const pct = Math.round((item.amount / detail.totalAmount) * 100);
            return (
              <div key={item.name}>
                <div className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="text-slate-300">{item.name}</span>
                  <span className="tabular-nums font-semibold text-white">{formatNZD(item.amount)}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/8">
                  <div className={`bar-grow h-full rounded-full ${accent.bar}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        {detail.keyFacts?.length > 0 && (
          <div className={`mt-8 rounded-2xl border p-5 ${accent.border} bg-white/3`}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Key facts</p>
            <ul className="space-y-2">
              {detail.keyFacts.map((fact) => (
                <li key={fact} className="flex gap-2.5 text-sm text-slate-300">
                  <span className={`mt-0.5 shrink-0 ${accent.text}`}>→</span>
                  {fact}
                </li>
              ))}
            </ul>
          </div>
        )}

        <button
          onClick={() => goTo('verify')}
          className="mt-10 w-full rounded-xl bg-violet-600 py-3.5 font-bold text-white shadow-lg shadow-violet-900/40 transition hover:bg-violet-500"
        >
          Have Your Say on this spending →
        </button>
      </div>
    );
  }

  return null;
}
