import { audit } from '../services/auditLog';
import { Request, Response } from 'express';
import Stripe from 'stripe';
import { env } from '../config/env';
import User, { IUser } from '../models/User';
import Payment from '../models/Payment';
import { publicUser } from '../utils/publicUser';
import { PLANS, PlanId, normalizePlan, stripePriceEnv, planFromStripePrice } from '../config/plans';

const isDummyKey = !env.STRIPE_SECRET_KEY;
// CareerGPT is a portfolio project: payments are Stripe TEST mode only. A live key is refused outright
// so a misconfigured deployment can never charge a real card.
const isLiveKey = (env.STRIPE_SECRET_KEY || '').startsWith('sk_live_');
const LIVE_KEY_MESSAGE = 'Checkout is disabled: this demo only runs in Stripe test mode. Use a test key (sk_test_...).';

const stripe = new Stripe(env.STRIPE_SECRET_KEY || 'sk_test_dummy_key_for_init', {} as any);

type Interval = 'monthly' | 'quarterly';

/**
 * Turn a paid Stripe invoice into the fields we keep. Pure, so it can be tested without Stripe.
 * The billing interval comes from the subscription metadata set at checkout; failing that it is inferred
 * from the amount (Pro at the 3-month price is quarterly; everything else is monthly).
 */
export const paymentFromInvoice = (inv: any, plan: PlanId, metaInterval?: string) => {
  const amountCents = Number(inv?.amount_paid ?? 0);
  if (!inv?.id || amountCents <= 0 || (plan !== 'pro' && plan !== 'premium')) return null;
  const quarterlyCents = Math.round(((PLANS.pro.priceQuarterly as number) || 0) * 100);
  const interval: Interval =
    metaInterval === 'quarterly' || metaInterval === 'monthly'
      ? metaInterval
      : plan === 'pro' && amountCents >= quarterlyCents ? 'quarterly' : 'monthly';
  const paidAtSec = inv?.status_transitions?.paid_at ?? inv?.created;
  return {
    plan: plan as 'pro' | 'premium',
    interval,
    amountCents,
    currency: String(inv?.currency || 'usd'),
    stripeInvoiceId: String(inv.id),
    paidAt: paidAtSec ? new Date(paidAtSec * 1000) : new Date(),
  };
};

/** Save one payment. Safe to call twice for the same invoice. */
const savePayment = async (user: IUser, inv: any, metaInterval?: string, metaPlan?: string) => {
  // The invoice can arrive before the checkout event has moved the user onto the paid plan, so trust the plan Stripe carries.
  const plan = metaPlan === 'pro' || metaPlan === 'premium' ? metaPlan : normalizePlan(user.plan);
  const p = paymentFromInvoice(inv, plan, metaInterval || user.planInterval);
  if (!p) return false;
  try {
    await Payment.updateOne({ stripeInvoiceId: p.stripeInvoiceId }, { $setOnInsert: { user: user._id, ...p } }, { upsert: true });
    return true;
  } catch (err: any) {
    if (err?.code === 11000) return true; // already recorded
    throw err;
  }
};

/**
 * Accounts that paid before payments were recorded have no rows yet. Look their paid invoices up in Stripe (test mode)
 * once, so the dashboard shows what they really paid. Quiet no-op when Stripe is not configured or a lookup fails.
 */
export const reconcileUserPayments = async (users: IUser[]): Promise<void> => {
  if (isDummyKey || isLiveKey) return;
  for (const user of users.slice(0, 10)) {
    if (!user.stripeSubscriptionId) continue;
    try {
      const sub: any = await stripe.subscriptions.retrieve(user.stripeSubscriptionId);
      const metaInterval = sub?.metadata?.interval;
      const list = await stripe.invoices.list({ subscription: user.stripeSubscriptionId, status: 'paid', limit: 24 });
      for (const inv of list.data) await savePayment(user, inv, metaInterval, sub?.metadata?.plan);
      if ((metaInterval === 'monthly' || metaInterval === 'quarterly') && user.planInterval !== metaInterval) {
        await User.updateOne({ _id: user._id }, { $set: { planInterval: metaInterval } });
      }
    } catch (err: any) {
      console.error('Payment reconcile skipped for a user:', err?.message);
    }
  }
};



const periodEndOf = (sub: any): Date | undefined => {
  const ts = sub?.current_period_end ?? sub?.items?.data?.[0]?.current_period_end;
  return ts ? new Date(ts * 1000) : undefined;
};

/** Which paid plan does this subscription correspond to? Metadata first, then the price id. */
const planFromSubscription = (sub: any): PlanId | null => {
  const meta = sub?.metadata?.plan;
  if (meta === 'pro' || meta === 'premium') return meta;
  return planFromStripePrice(sub?.items?.data?.[0]?.price?.id);
};

const applySubscription = async (user: IUser, sub: any, planHint?: PlanId | null) => {
  const plan = planHint || planFromSubscription(sub);
  if (!plan || plan === 'free') return;
  const wasPlan = normalizePlan(user.plan);
  if (wasPlan !== plan) await audit(null, 'billing.plan_changed', { actor: user, meta: { from: wasPlan, to: plan, via: 'stripe' } });
  user.plan = plan;
  if (wasPlan !== plan || !user.planStartedAt) user.planStartedAt = new Date(); // usage cycle restarts on a plan change
  user.stripeSubscriptionId = sub.id;
  if (sub?.metadata?.interval === 'monthly' || sub?.metadata?.interval === 'quarterly') user.planInterval = sub.metadata.interval;
  if (typeof sub.customer === 'string') user.stripeCustomerId = sub.customer;
  user.planRenewsAt = periodEndOf(sub);
  user.planCancelAtPeriodEnd = !!sub.cancel_at_period_end;
  // An active subscription means any earlier payment problem is resolved.
  if (sub.status === 'active' || sub.status === 'trialing') user.paymentFailedAt = undefined;
  await user.save();
};

const downgradeToFree = async (user: IUser) => {
  await audit(null, 'billing.plan_changed', { actor: user, meta: { from: normalizePlan(user.plan), to: 'free', via: 'stripe' } });
  user.plan = 'free';
  user.stripeSubscriptionId = undefined;
  user.planInterval = undefined;
  user.planRenewsAt = undefined;
  user.planCancelAtPeriodEnd = false;
  user.paymentFailedAt = undefined;
  user.planStartedAt = new Date();
  await user.save();
};

// @desc    Create Stripe Checkout Session
// @route   POST /api/stripe/create-checkout-session
// @access  Protected
export const createCheckoutSession = async (req: Request, res: Response): Promise<void> => {
  try {
    const plan = normalizePlan(req.body.plan);
    const interval: Interval = req.body.interval === 'quarterly' ? 'quarterly' : 'monthly';
    const user = (req as any).user as IUser;

    if (isDummyKey) {
      // The detail goes to the server log, not to visitors of a public site.
      console.error('Checkout unavailable: STRIPE_SECRET_KEY (test key) is not set on the server.');
      res.status(503).json({
        code: 'CHECKOUT_UNAVAILABLE',
        message: 'Demo checkout is temporarily unavailable. Your plan has not changed.',
      });
      return;
    }
    if (isLiveKey) {
      res.status(400).json({ message: LIVE_KEY_MESSAGE });
      return;
    }
    if (plan === 'free') {
      res.status(400).json({ message: 'Invalid subscription plan selected.' });
      return;
    }
    if (plan === 'premium' && interval === 'quarterly') {
      res.status(400).json({ message: 'Premium is billed monthly.' });
      return;
    }
    if (normalizePlan(user.plan) === plan && user.stripeSubscriptionId) {
      res.status(400).json({ message: 'You are already on this plan.' });
      return;
    }

    const cfg = PLANS[plan];
    const priceId = stripePriceEnv()[`${plan}:${interval}`];
    const cents = Math.round((interval === 'quarterly' ? (cfg.priceQuarterly as number) : cfg.priceMonthly) * 100);

    const lineItem = priceId
      ? { price: priceId, quantity: 1 }
      : {
          price_data: {
            currency: 'usd',
            product_data: { name: `CareerGPT ${cfg.name}` },
            unit_amount: cents,
            recurring: { interval: 'month' as const, interval_count: interval === 'quarterly' ? 3 : 1 },
          },
          quantity: 1,
        };

    const metadata = { userId: String(user._id), plan, interval };
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [lineItem],
      mode: 'subscription',
      ...(user.stripeCustomerId ? { customer: user.stripeCustomerId } : { customer_email: user.email }),
      success_url: `${env.CLIENT_URL.split(',')[0].trim().replace(/\/$/, '')}/dashboard?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.CLIENT_URL.split(',')[0].trim().replace(/\/$/, '')}/pricing`,
      metadata,
      subscription_data: { metadata },
      custom_text: { submit: { message: 'Demo checkout — test mode, no real charge. Use test card 4242 4242 4242 4242.' } },
    });

    await audit(req, 'billing.checkout_started', { actor: user, meta: { plan, interval } });
    res.json({ success: true, url: session.url });
  } catch (error: any) {
    console.error('Stripe Session Error:', error);
    console.error('Failed to create checkout session.', error); // the detail stays in the server log
    res.status(500).json({ message: 'Failed to create checkout session.' });
  }
};

// @desc    Verify Stripe Checkout Session & update user subscription (used right after the redirect)
// @route   POST /api/stripe/verify-session
// @access  Protected
export const verifyCheckoutSession = async (req: Request, res: Response): Promise<void> => {
  try {
    const sessionId = typeof req.body.sessionId === 'string' && req.body.sessionId.length <= 200 ? req.body.sessionId : '';
    if (!sessionId) {
      res.status(400).json({ message: 'Session ID is required.' });
      return;
    }
    const me = (req as any).user as IUser;

    const session: any = await stripe.checkout.sessions.retrieve(sessionId, { expand: ['subscription'] });
    if (!(session.payment_status === 'paid' || session.status === 'complete')) {
      res.status(400).json({ message: 'Stripe session payment not completed.' });
      return;
    }

    const targetUserId = session.metadata?.userId;
    const targetPlan = normalizePlan(session.metadata?.plan);
    if (!targetUserId || targetPlan === 'free') {
      res.status(400).json({ message: 'Invalid session metadata.' });
      return;
    }
    // A payment session can only upgrade the account that started it.
    if (String(me._id) !== String(targetUserId)) {
      res.status(403).json({ message: 'This payment session belongs to a different account.' });
      return;
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      res.status(404).json({ message: 'User not found.' });
      return;
    }
    if (session.customer && typeof session.customer === 'string') user.stripeCustomerId = session.customer;
    const sub = typeof session.subscription === 'object' && session.subscription ? session.subscription : { id: session.subscription };
    await applySubscription(user, { ...sub, customer: session.customer }, targetPlan);

    res.json({ success: true, user: publicUser(user) });
  } catch (error: any) {
    console.error('Stripe Verification Error:', error);
    console.error('Failed to verify session.', error); // the detail stays in the server log
    res.status(500).json({ message: 'Failed to verify session.' });
  }
};

// @desc    Open the Stripe customer portal (manage payment method / cancel)
// @route   POST /api/stripe/create-portal-session
// @access  Protected
export const createPortalSession = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = (req as any).user as IUser;
    if (isDummyKey) {
      console.error('Billing portal unavailable: STRIPE_SECRET_KEY (test key) is not set on the server.');
      res.status(503).json({ code: 'CHECKOUT_UNAVAILABLE', message: 'Demo billing is temporarily unavailable.' });
      return;
    }
    if (isLiveKey) {
      res.status(400).json({ message: LIVE_KEY_MESSAGE });
      return;
    }
    if (!user.stripeCustomerId) {
      res.status(400).json({ message: 'No active subscription found for this account.' });
      return;
    }
    const portal = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${env.CLIENT_URL.split(',')[0].trim().replace(/\/$/, '')}/settings`,
    });
    res.json({ success: true, url: portal.url });
  } catch (error: any) {
    console.error('Stripe Portal Error:', error);
    console.error('Could not open the billing portal.', error); // the detail stays in the server log
    res.status(500).json({ message: 'Could not open the billing portal.' });
  }
};

// @desc    Stripe webhook (keeps plans in sync: upgrades, renewals, cancellations)
// @route   POST /api/stripe/webhook   (mounted with a raw body in index.ts)
// @access  Public, verified by signature
export const stripeWebhook = async (req: Request, res: Response): Promise<void> => {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (isDummyKey || isLiveKey || !secret) {
    res.status(400).json({ message: 'Stripe webhook is not configured.' });
    return;
  }
  let event: any;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'] as string, secret);
  } catch (err: any) {
    res.status(400).json({ message: `Webhook signature verification failed: ${err.message}` });
    return;
  }

  try {
    const obj: any = event.data.object;
    const findUser = async (sub: any) =>
      (sub?.metadata?.userId && (await User.findById(sub.metadata.userId))) ||
      (sub?.id && (await User.findOne({ stripeSubscriptionId: sub.id }))) ||
      (typeof sub?.customer === 'string' && (await User.findOne({ stripeCustomerId: sub.customer }))) ||
      null;

    switch (event.type) {
      case 'checkout.session.completed': {
        const userId = obj.metadata?.userId;
        const plan = normalizePlan(obj.metadata?.plan);
        if (userId && plan !== 'free' && obj.subscription) {
          const user = await User.findById(userId);
          if (user) {
            if (typeof obj.customer === 'string') user.stripeCustomerId = obj.customer;
            const sub = await stripe.subscriptions.retrieve(obj.subscription as string);
            await applySubscription(user, sub, plan);
          }
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const user = await findUser(obj);
        if (user) {
          if (['canceled', 'unpaid', 'incomplete_expired'].includes(obj.status)) await downgradeToFree(user);
          else await applySubscription(user, obj);
        }
        break;
      }
      case 'invoice.payment_failed': {
        // Grace period: keep the plan while Stripe retries the card. If it is never fixed, Stripe cancels
        // the subscription and customer.subscription.deleted drops the account to Free.
        const subId = typeof obj.subscription === 'string' ? obj.subscription : obj.subscription?.id;
        const user = (subId && (await User.findOne({ stripeSubscriptionId: subId }))) ||
          (typeof obj.customer === 'string' && (await User.findOne({ stripeCustomerId: obj.customer }))) || null;
        if (user) {
          if (!user.paymentFailedAt) user.paymentFailedAt = new Date();
          await user.save();
        }
        break;
      }
      case 'invoice.paid': {
        const user = typeof obj.customer === 'string' ? await User.findOne({ stripeCustomerId: obj.customer }) : null;
        if (user) {
          // Every paid invoice is one payment: a first purchase, or a monthly / 3-monthly renewal.
          await savePayment(user, obj, obj.subscription_details?.metadata?.interval, obj.subscription_details?.metadata?.plan);
          if (user.paymentFailedAt) { user.paymentFailedAt = undefined; await user.save(); }
        }
        break;
      }
      case 'customer.subscription.deleted': {
        const user = await findUser(obj);
        if (user) await downgradeToFree(user);
        break;
      }
      default:
        break;
    }
    res.json({ received: true });
  } catch (error: any) {
    console.error('Stripe webhook handler error:', error);
    res.status(500).json({ message: 'Webhook handler failed.' });
  }
};
