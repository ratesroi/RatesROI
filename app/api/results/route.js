import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Submission from '@/lib/models/Submission';
import { CATEGORIES } from '@/lib/pairwise';

// Normalizes alternative category labels to the canonical results taxonomy.
const CATEGORY_KEY_MAP = {
  Infrastructure: 'Roads & Transport',
  'Recreation & Play': 'Parks & Reserves',
  'Arts & Heritage': 'Community Services',
  'City Library': 'Libraries',
  'Resource Recovery': 'Water & Waste',
  'Economic Development': 'Economic Development',
  Governance: 'Public Safety',
};

function normalizeCategoryKey(key) {
  return CATEGORY_KEY_MAP[key] ?? key;
}

function toNumber(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

export async function GET() {
  try {
    await dbConnect();

    const submissions = await Submission.find({}).lean();

    if (submissions.length === 0) {
      return NextResponse.json({
        results: CATEGORIES.map((name) => ({ name, score: 0 })),
        count: 0,
      });
    }

    // Accumulate scores across all submissions.
    const totals = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));
    const counts = Object.fromEntries(CATEGORIES.map((c) => [c, 0]));

    const individuals = [];

    submissions.forEach((sub) => {
      // scores is stored as a plain object (Mixed type)
      const scores = sub.scores ?? {};
      const normalizedScores = {};

      Object.entries(scores).forEach(([key, value]) => {
        const normalizedKey = normalizeCategoryKey(key);
        const numericValue = toNumber(value);

        if (totals[normalizedKey] !== undefined) {
          totals[normalizedKey] += numericValue;
          counts[normalizedKey]++;
          normalizedScores[normalizedKey] = (normalizedScores[normalizedKey] ?? 0) + numericValue;
        }
      });

      const individualScores = CATEGORIES.map((name) => ({
        name,
        score: Math.round(normalizedScores[name] ?? 0),
      }));

      const top = individualScores.reduce((best, current) => (
        current.score > best.score ? current : best
      ), individualScores[0]);

      individuals.push({
        method: sub.method,
        scores: individualScores,
        topCategory: top?.name ?? null,
        topScore: top?.score ?? 0,
      });
    });

    const results = CATEGORIES.map((name) => ({
      name,
      score: counts[name] > 0 ? Math.round(totals[name] / counts[name]) : 0,
    })).sort((a, b) => b.score - a.score);

    return NextResponse.json({ results, count: submissions.length, individuals });
  } catch (error) {
    console.error('[results]', error);
    return NextResponse.json({ error: 'Failed to fetch results' }, { status: 500 });
  }
}
