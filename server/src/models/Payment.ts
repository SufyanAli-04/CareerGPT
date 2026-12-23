import mongoose, { Document, Schema } from 'mongoose';

/**
 * One row per paid Stripe invoice (test mode only). The dashboard's "Demo revenue" is the sum of these,
 * so a Pro customer who paid $29 for 3 months counts as $29, not as a monthly $12.
 */
export interface IPayment extends Document {
  user: mongoose.Types.ObjectId;
  plan: 'pro' | 'premium';
  interval: 'monthly' | 'quarterly';
  amountCents: number;
  currency: string;
  stripeInvoiceId: string;
  paidAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    plan: { type: String, enum: ['pro', 'premium'], required: true },
    interval: { type: String, enum: ['monthly', 'quarterly'], required: true },
    amountCents: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'usd' },
    // Unique, so a webhook that is delivered twice (or a re-sync) can never count a payment twice.
    stripeInvoiceId: { type: String, required: true, unique: true },
    paidAt: { type: Date, required: true },
  },
  { timestamps: true }
);

export default mongoose.model<IPayment>('Payment', PaymentSchema);
