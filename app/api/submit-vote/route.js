import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Submission from '@/lib/models/Submission';

export async function POST(request) {
  try {
    const body = await request.json();
    const { sessionToken, method, scores, notes } = body;

    if (!sessionToken || !method || !scores || typeof scores !== 'object') {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    if (!['pairwise', 'allocation'].includes(method)) {
      return NextResponse.json({ error: 'Invalid method' }, { status: 400 });
    }

    await dbConnect();

    // Upsert — one submission per hashed session token.
    // If the same person submits again (same rates number + email hash)
    // their previous vote is overwritten, preventing double-counting.
    await Submission.findOneAndUpdate(
      { sessionToken },
      { $set: { method, scores, notes: notes ?? '', createdAt: new Date() }, $setOnInsert: { sessionToken } },
      { upsert: true, new: true, runValidators: false }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[submit-vote]', error);
    return NextResponse.json({ error: 'Failed to submit vote' }, { status: 500 });
  }
}
