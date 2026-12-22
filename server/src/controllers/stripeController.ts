import { Request, Response } from 'express';
import Stripe from 'stripe';
import { env } from '../config/env';
import User, { IUser } from '../models/User';
import { PLANS, PlanId, normalizePlan, stripePriceEnv, planFromStripePrice } from '../config/plans';

const isDummyKey = !env.STRIPE_SECRET_KEY;
// CareerGPT is a portfolio project: payments are Stripe TEST mode only. A live key is refused outright
// so a misconfigured deployment can never charge a real card.
const isLiveKey = (env.STRIPE_SECRET_KEY || '').startsWith('sk_live_');
const LIVE_KEY_MESSAGE = 'Checkout is disabled: this demo only runs in Stripe test mode. Use a test key (sk_test_...).';

const stripe = new Stripe(env.STRIPE_SECRET_KEY || 'sk_test_dummy_key_for_init', {} as any);

type Interval = 'monthly' | 'quarterly';


const publicUser = (u: IUser) => ({
  _id: u._id,
  name: u.name,
  email: u.email,
  avatar: u.avatar,
  currentRole: u.currentRole,
  targetRole: u.targetRole,
  experienceLevel: u.experienceLevel,
  goals: u.goals,
  firstName: u.firstName,
  lastName: u.lastName,
  dateOfBirth: u.dateOfBirth,
  phoneNumber: u.phoneNumber,
  userRole: u.userRole,
  country: u.country,
  city: u.city,
  postalCode: u.postalCode,
  language: u.language,
  theme: u.theme,
  plan: u.plan,
  onboardingCompleted: u.onboardingCompleted,
  planRenewsAt: u.planRenewsAt,
});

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
  user.plan = plan;
  if (wasPlan !== plan || !user.planStartedAt) user.planStartedAt = new Date(); // usage cycle restarts on a plan change
  user.stripeSubscriptionId = sub.id;
  if (typeof sub.customer === 'string') user.stripeCustomerId = sub.customer;
  user.planRenewsAt = periodEndOf(sub);
  user.planCancelAtPeriodEnd = !!sub.cancel_at_period_end;
  // An active subscription means any earlier payment problem is resolved.
  if (sub.status === 'active' || sub.status === 'trialing') user.paymentFailedAt = undefined;
  await user.save();
};

const downgradeToFree = async (user: IUser) => {
  user.plan = 'free';
  user.stripeSubscriptionId = undefined;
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

    res.json({ success: true, url: session.url });
  } catch (error: any) {
    console.error('Stripe Session Error:', error);
    res.status(500).json({ message: 'Failed to create checkout session.', error: error.message });
  }
};

// @desc    Verify Stripe Checkout Session & update user subscription (used right after the redirect)
// @route   POST /api/stripe/verify-session
// @access  Protected
export const verifyCheckoutSession = async (req: Request, res: Response): Promise<void> => {
  try {
    const { sessionId } = req.body;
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
    res.status(500).json({ message: 'Failed to verify session.', error: error.message });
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
    res.status(500).json({ message: 'Could not open the billing portal.', error: error.message });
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
        if (user && user.paymentFailedAt) { user.paymentFailedAt = undefined; await user.save(); }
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
