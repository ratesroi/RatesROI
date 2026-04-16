import mongoose from 'mongoose';

/**
 * Anonymous submission — no personal data stored.
 * Session token is a SHA-256 hash of (ratesNumber + email) generated
 * entirely in the browser. The server never sees rates number or email.
 */
const SubmissionSchema = new mongoose.Schema({
  sessionToken: { type: String, required: true },
  method: { type: String, enum: ['pairwise', 'allocation'], required: true },
  // Map of category name → score (0–100).
  // Pairwise: win-rate ×100.  Allocation: user-set percentage.
  scores: { type: mongoose.Schema.Types.Mixed, required: true },
  notes: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now },
});

// One submission per session — upsert keeps it idempotent.
SubmissionSchema.index({ sessionToken: 1 }, { unique: true });

export default mongoose.models.Submission ||
  mongoose.model('Submission', SubmissionSchema);
