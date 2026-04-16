import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import BudgetData from '@/lib/models/BudgetData';

/** GET /api/budget — returns the most recently updated budget year */
export async function GET() {
  try {
    await dbConnect();

    const data = await BudgetData.findOne({}).sort({ updatedAt: -1 }).lean();

    if (!data) {
      return NextResponse.json({ error: 'No budget data loaded yet' }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error('[budget GET]', error);
    return NextResponse.json({ error: 'Failed to fetch budget' }, { status: 500 });
  }
}

/** PUT /api/budget — upsert a full budget year (used by seed script) */
export async function PUT(request) {
  try {
    await dbConnect();

    const body = await request.json();
    const { year, totalRates, sourceLabel, sourceUrl, categories } = body;

    if (!year || !totalRates || !categories) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const result = await BudgetData.findOneAndUpdate(
      { year },
      { year, totalRates, sourceLabel, sourceUrl, categories, updatedAt: new Date() },
      { upsert: true, new: true, runValidators: true }
    );

    return NextResponse.json({ success: true, id: result._id });
  } catch (error) {
    console.error('[budget PUT]', error);
    return NextResponse.json({ error: 'Failed to save budget' }, { status: 500 });
  }
}
