import { DB_VALUES, PLANS, normalizePlan } from '../config/plans';
import { Response } from 'express';
import { AuthRequest } from '../middleware/authMiddleware';
import User from '../models/User';
import Resume from '../models/Resume';
import Job from '../models/Job';
import Chat from '../models/Chat';
import Interview from '../models/Interview';
import Roadmap from '../models/Roadmap';
import Notes from '../models/Notes';
import JobListing, { CURRENCIES, EXPERIENCE_LEVELS, JOB_CATEGORIES, JOB_TYPES } from '../models/JobListing';
import Payment from '../models/Payment';
import { reconcileUserPayments } from './stripeController';
import Booking, { ACTIVE_BOOKING_STATUSES, SESSION_TYPES } from '../models/Booking';
import Session from '../models/Session';
import AuditLog from '../models/AuditLog';
import { audit } from '../services/auditLog';
import { int, oneOf } from '../utils/validate';

// Helper: Format month name
const getMonthName = (monthIndex: number): string => {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return months[monthIndex];
};


const escapeRegex = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const DAY = 24 * 60 * 60 * 1000;
const NOT_GUEST = { userRole: { $ne: 'Guest' } };

// Money label for a job, e.g. "$90k–$120k / year" or "PKR 250k–350k / month".
const salaryLabel = (min?: number, max?: number, currency?: string): string => {
  if (!min && !max) return '';
  const fmt = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n));
  const sym: Record<string, string> = { USD: '$', GBP: '£', EUR: '€', PKR: 'PKR ', AED: 'AED ' };
  const cur = currency || 'USD';
  const per = ['USD', 'GBP', 'EUR'].includes(cur) ? ' / year' : ' / month';
  const prefix = sym[cur] ?? `${cur} `;
  // A currency symbol is repeated on both ends ($90k–$120k); a currency code is not (PKR 250k–350k).
  const upper = prefix.trim().length === 1 ? prefix : '';
  if (min && max) return `${prefix}${fmt(min)}–${upper}${fmt(max)}${per}`;
  return `${prefix}${fmt((min || max) as number)}+${per}`;
};

const jobDisplayStatus = (job: { status?: string; deadline?: Date }): 'live' | 'draft' | 'expired' => {
  if (job.status === 'draft') return 'draft';
  if (job.deadline) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(job.deadline) < today) return 'expired';
  }
  return 'live';
};

// ─── 1. Admin Dashboard Stats ──────────────────────────────────────────────────
// "Users" means ordinary accounts (role User). Admin accounts are counted separately and guests are never counted,
// so the dashboard, the Users page header and the plan counts always agree.
const COUNTED_USERS = { userRole: 'User' };

const pktToday = (): string => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Karachi' });

export const getDashboardStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const now = Date.now();
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const firstDay = new Date(today.getTime() - 13 * DAY); // 14 days including today

    // Accounts on a paid plan that have no recorded payment yet (they paid before payments were kept) are looked up in Stripe once.
    const paidAccounts = await User.find({ ...COUNTED_USERS, plan: { $in: [...DB_VALUES.pro, ...DB_VALUES.premium] } })
      .select('plan planInterval stripeSubscriptionId stripeCustomerId')
      .lean();
    const paidIds = paidAccounts.map((u: any) => u._id);
    const withPayments = new Set((await Payment.distinct('user', { user: { $in: paidIds } })).map(String));
    const unrecorded = paidAccounts.filter((u: any) => !withPayments.has(String(u._id)) && u.stripeSubscriptionId);
    if (unrecorded.length) {
      await Promise.race([
        reconcileUserPayments(unrecorded as any),
        new Promise((r) => setTimeout(r, 6000)), // never hold the dashboard hostage to Stripe
      ]);
    }

    const [
      totalUsers,
      adminAccounts,
      activeUsers,
      proUsers,
      premiumPlanUsers,
      suspendedUsers,
      totalResumes,
      totalJobMatches,
      totalChats,
      totalInterviews,
      totalRoadmaps,
      totalNotes,
      recentSignups,
      jobs,
      bookings,
    ] = await Promise.all([
      User.countDocuments(COUNTED_USERS),
      User.countDocuments({ userRole: 'Admin' }),
      User.countDocuments({ ...COUNTED_USERS, lastLoginAt: { $gte: new Date(now - 7 * DAY) } }),
      User.countDocuments({ ...COUNTED_USERS, plan: { $in: DB_VALUES.pro } }),
      User.countDocuments({ ...COUNTED_USERS, plan: { $in: DB_VALUES.premium } }),
      User.countDocuments({ ...COUNTED_USERS, suspended: true }),
      Resume.countDocuments(),
      Job.countDocuments(),
      Chat.countDocuments(),
      Interview.countDocuments(),
      Roadmap.countDocuments(),
      Notes.countDocuments(),
      User.find({ ...COUNTED_USERS, createdAt: { $gte: firstDay } }).select('createdAt').lean(),
      JobListing.find().select('status deadline').lean(),
      Booking.find().select('status date').lean(),
    ]);

    // Revenue = money actually paid (every recorded invoice, including renewals). Paid accounts with no record at all
    // (no Stripe subscription to look up) are counted at their plan's price and flagged as estimated.
    const [paidAgg, recordedUsers] = await Promise.all([
      Payment.aggregate([{ $group: { _id: null, cents: { $sum: '$amountCents' }, count: { $sum: 1 } } }]),
      Payment.distinct('user', { user: { $in: paidIds } }),
    ]);
    const recordedSet = new Set(recordedUsers.map(String));
    const priceFor = (u: any) => {
      const plan = normalizePlan(u.plan);
      if (plan === 'premium') return PLANS.premium.priceMonthly;
      return u.planInterval === 'quarterly' ? (PLANS.pro.priceQuarterly as number) : PLANS.pro.priceMonthly;
    };
    const estimatedAccounts = paidAccounts.filter((u: any) => !recordedSet.has(String(u._id)));
    const collected = (paidAgg[0]?.cents ?? 0) / 100 + estimatedAccounts.reduce((n: number, u: any) => n + priceFor(u), 0);
    // Per-month equivalent of what current subscribers pay: $29 per 3 months counts as $9.67 a month.
    const monthlyRunRate = paidAccounts.reduce(
      (n: number, u: any) => n + (u.planInterval === 'quarterly' && normalizePlan(u.plan) === 'pro' ? (PLANS.pro.priceQuarterly as number) / 3 : priceFor(u)),
      0
    );

    const dailySignups = Array.from({ length: 14 }, (_, i) => {
      const start = new Date(firstDay.getTime() + i * DAY);
      const end = new Date(start.getTime() + DAY);
      const count = recentSignups.filter((u: any) => u.createdAt >= start && u.createdAt < end).length;
      return { label: `${getMonthName(start.getMonth())} ${start.getDate()}`, count };
    });

    const jobCounts = { live: 0, draft: 0, expired: 0 };
    jobs.forEach((j: any) => { jobCounts[jobDisplayStatus(j)] += 1; });

    // Same rules as the Session Bookings page: an approved session in the past counts as completed.
    const todayKey = pktToday();
    const bookingCounts = { pending: 0, upcoming: 0, completed: 0, cancelled: 0 };
    bookings.forEach((b: any) => {
      if (b.status === 'cancelled') bookingCounts.cancelled += 1;
      else if (b.status === 'completed') bookingCounts.completed += 1;
      else if (b.status === 'pending') bookingCounts.pending += 1;
      else if (b.date < todayKey) bookingCounts.completed += 1;
      else bookingCounts.upcoming += 1;
    });

    res.json({
      success: true,
      stats: {
        totalUsers,
        adminAccounts,
        activeUsers,
        premiumUsers: proUsers + premiumPlanUsers,
        proUsers,
        premiumPlanUsers,
        // What paid accounts have paid so far in Stripe test mode, so a 3-month Pro payment counts as $29. Demo money only.
        demoRevenue: Math.round(collected * 100) / 100,
        demoRunRate: Math.round(monthlyRunRate * 100) / 100,
        demoEstimatedAccounts: estimatedAccounts.length,
        totalResumes,
        totalJobMatches,
        totalInterviews,
        totalRoadmaps,
        dailySignups,
        planMix: { free: Math.max(0, totalUsers - proUsers - premiumPlanUsers), pro: proUsers, premium: premiumPlanUsers },
        attention: { pendingBookings: bookingCounts.pending, draftJobs: jobCounts.draft, expiredJobs: jobCounts.expired, suspendedUsers },
        jobs: { ...jobCounts, total: jobs.length },
        bookings: { ...bookingCounts, total: bookings.length },
        features: [
          { name: 'Resume Analyzer', count: totalResumes },
          { name: 'Job Matcher', count: totalJobMatches },
          { name: 'Career Chatbot', count: totalChats },
          { name: 'Interview Prep', count: totalInterviews },
          { name: 'Career Roadmap', count: totalRoadmaps },
          { name: 'Learning Hub', count: totalNotes },
        ],
      },
    });
  } catch (error) {
    console.error('Dashboard Stats Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── Recent activity (dashboard list and notification bell) ───────────────────
export const getActivity = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const [users, resumes, bookings, upgraded, jobs] = await Promise.all([
      User.find(NOT_GUEST).sort({ createdAt: -1 }).limit(8).select('name plan createdAt userRole').lean(),
      Resume.find().sort({ createdAt: -1 }).limit(8).select('atsScore createdAt user').populate('user', 'name userRole').lean(),
      Booking.find().sort({ createdAt: -1 }).limit(8).select('name sessionType createdAt').lean(),
      User.find({ userRole: 'User', plan: { $in: [...DB_VALUES.pro, ...DB_VALUES.premium] }, planStartedAt: { $exists: true } })
        .sort({ planStartedAt: -1 })
        .limit(6)
        .select('name plan planStartedAt')
        .lean(),
      JobListing.find({ status: { $ne: 'draft' } }).sort({ createdAt: -1 }).limit(4).select('title createdAt').lean(),
    ]);

    type Ev = { type: 'signup' | 'resume' | 'booking' | 'upgrade' | 'job'; name: string; text: string; at: Date };
    const events: Ev[] = [];
    users.filter((u: any) => u.userRole !== 'Admin').forEach((u: any) =>
      events.push({ type: 'signup', name: u.name, text: `created an account and chose the ${PLANS[normalizePlan(u.plan)].name} plan`, at: u.createdAt })
    );
    resumes.forEach((r: any) => {
      if (!r.user || r.user.userRole === 'Guest') return;
      events.push({ type: 'resume', name: r.user.name, text: `ran a resume analysis (ATS score ${r.atsScore ?? 0})`, at: r.createdAt });
    });
    bookings.forEach((b: any) =>
      events.push({ type: 'booking', name: b.name, text: `requested a ${b.sessionType || 'Career Guidance'} session`, at: b.createdAt })
    );
    upgraded.forEach((u: any) =>
      events.push({ type: 'upgrade', name: u.name, text: `upgraded to ${PLANS[normalizePlan(u.plan)].name} (demo checkout, test mode)`, at: u.planStartedAt })
    );
    jobs.forEach((j: any) => events.push({ type: 'job', name: 'Admin', text: `published the job “${j.title}”`, at: j.createdAt }));

    events.sort((x, y) => +new Date(y.at) - +new Date(x.at));
    res.json({ success: true, events: events.slice(0, 12) });
  } catch (error) {
    console.error('Activity Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── 2. Growth Analytics ───────────────────────────────────────────────────────
export const getGrowthAnalytics = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const now = new Date();
    const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const startOfSixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const [thisMonthCount, prevMonthCount] = await Promise.all([
      User.countDocuments({ createdAt: { $gte: startOfThisMonth } }),
      User.countDocuments({
        createdAt: {
          $gte: startOfPrevMonth,
          $lt: startOfThisMonth,
        },
      }),
    ]);

    let growthPercentage = 0;
    if (prevMonthCount > 0) {
      growthPercentage = parseFloat((((thisMonthCount - prevMonthCount) / prevMonthCount) * 100).toFixed(1));
    } else if (thisMonthCount > 0) {
      growthPercentage = 100;
    }

    // Monthly signups trend
    const trendData = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const count = await User.countDocuments({
        createdAt: { $gte: start, $lt: end },
      });
      trendData.push({
        month: getMonthName(start.getMonth()) + ' ' + start.getFullYear().toString().slice(-2),
        users: count,
      });
    }

    res.json({
      success: true,
      growth: {
        thisMonthUsers: thisMonthCount,
        previousMonthUsers: prevMonthCount,
        growthPercentage,
        monthlyTrend: trendData,
      },
    });
  } catch (error) {
    console.error('Growth Analytics Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── 3. Feature Usage Tracking ────────────────────────────────────────────────
export const getFeatureUsage = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const [resumes, jobMatches, chatbot, interviews, roadmaps] = await Promise.all([
      Resume.countDocuments(),
      Job.countDocuments(),
      Chat.countDocuments(),
      Interview.countDocuments(),
      Roadmap.countDocuments(),
    ]);

    res.json({
      success: true,
      features: [
        { name: 'Resume Analyzer', count: resumes },
        { name: 'Job Matcher', count: jobMatches },
        { name: 'Career Chatbot', count: chatbot },
        { name: 'Interview Coach', count: interviews },
        { name: 'Roadmap Generator', count: roadmaps },
      ],
    });
  } catch (error) {
    console.error('Feature Usage Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── 4. Users Management ──────────────────────────────────────────────────────
export const getUsers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    // Query values must be single text values (?search[]=x or ?search[a]=x would otherwise arrive as arrays or objects).
    const qs = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);
    const search = qs(req.query.search).slice(0, 100);
    const page = qs(req.query.page, '1');
    const limit = qs(req.query.limit, '8');
    const role = qs(req.query.role);
    const status = qs(req.query.status);
    const plan = qs(req.query.plan);
    const sort = qs(req.query.sort, 'newest');
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 8));

    const query: any = {};
    if (search.trim()) {
      const rx = escapeRegex(search.trim());
      query.$or = [{ name: { $regex: rx, $options: 'i' } }, { email: { $regex: rx, $options: 'i' } }];
    }
    // Guests are throwaway visitor accounts: only listed when you filter for them.
    if (['Admin', 'User', 'Guest'].includes(role)) query.userRole = role;
    else query.userRole = { $ne: 'Guest' };
    if (status === 'active') query.suspended = { $ne: true };
    if (status === 'suspended') query.suspended = true;
    if (['free', 'pro', 'premium'].includes(plan)) query.plan = { $in: DB_VALUES[plan as 'free' | 'pro' | 'premium'] };

    const order: any = sort === 'oldest' ? { createdAt: 1 } : sort === 'name' ? { name: 1 } : { createdAt: -1 };

    const [total, overall, admins, users] = await Promise.all([
      User.countDocuments(query),
      User.countDocuments(COUNTED_USERS),
      User.countDocuments({ userRole: 'Admin' }),
      User.find(query)
        .select('name email avatar userRole plan suspended createdAt')
        .sort(order)
        .collation({ locale: 'en', strength: 2 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
    ]);

    res.json({
      success: true,
      users: users.map((u: any) => ({ ...u, plan: normalizePlan(u.plan), suspended: !!u.suspended })),
      overall,
      admins,
      pagination: { total, page: pageNum, pages: Math.max(1, Math.ceil(total / limitNum)) },
    });
  } catch (error) {
    console.error('Get Users Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const toggleSuspendUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (user.userRole === 'Admin') {
      res.status(400).json({ success: false, message: 'Cannot suspend an Admin user' });
      return;
    }

    user.suspended = !user.suspended;
    await user.save();
    if (user.suspended) await Session.deleteMany({ user: user._id }); // a suspended account is signed out right away
    await audit(req, user.suspended ? 'admin.user_suspend' : 'admin.user_unsuspend', { actor: req.user, target: String(user._id), meta: { targetEmail: user.email } });

    res.json({
      success: true,
      message: user.suspended ? 'User account suspended' : 'User account unsuspended',
      suspended: user.suspended,
    });
  } catch (error) {
    console.error('Toggle Suspend Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const deleteUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      res.status(404).json({ success: false, message: 'User not found' });
      return;
    }

    if (user.userRole === 'Admin') {
      res.status(400).json({ success: false, message: 'Cannot delete an Admin user' });
      return;
    }

    // Cascade delete all associated collections
    const userId = user._id;
    await Promise.all([
      User.deleteOne({ _id: userId }),
      Resume.deleteMany({ user: userId }),
      Job.deleteMany({ user: userId }),
      Chat.deleteMany({ user: userId }),
      Interview.deleteMany({ user: userId }),
      Roadmap.deleteMany({ user: userId }),
      Notes.deleteMany({ user: userId }),
      Session.deleteMany({ user: userId }),
    ]);
    await audit(req, 'admin.user_delete', { actor: req.user, target: String(userId), meta: { targetEmail: user.email } });

    res.json({ success: true, message: 'User and all associated data deleted' });
  } catch (error) {
    console.error('Delete User Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── 5. Job Listings Management (CRUD Self-Job DB) ─────────────────────────────
export const getJobListings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const qs = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback);
    const search = qs(req.query.search).slice(0, 100);
    const page = qs(req.query.page, '1');
    const limit = qs(req.query.limit, '8');
    const category = qs(req.query.category);
    const status = qs(req.query.status);
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit) || 8));

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const and: any[] = [];
    if (search.trim()) {
      const rx = escapeRegex(search.trim());
      and.push({ $or: [{ title: { $regex: rx, $options: 'i' } }, { company: { $regex: rx, $options: 'i' } }] });
    }
    if (category) and.push({ category });
    if (status === 'draft') and.push({ status: 'draft' });
    if (status === 'live') and.push({ status: { $ne: 'draft' } }, { $or: [{ deadline: { $exists: false } }, { deadline: null }, { deadline: { $gte: startOfToday } }] });
    if (status === 'expired') and.push({ status: { $ne: 'draft' } }, { deadline: { $lt: startOfToday } });
    const query = and.length ? { $and: and } : {};

    const [total, all, liveCount, jobs] = await Promise.all([
      JobListing.countDocuments(query),
      JobListing.countDocuments(),
      JobListing.countDocuments({ status: { $ne: 'draft' }, $or: [{ deadline: { $exists: false } }, { deadline: null }, { deadline: { $gte: startOfToday } }] }),
      JobListing.find(query).sort({ createdAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
    ]);

    res.json({
      success: true,
      jobs: jobs.map((j: any) => ({ ...j, displayStatus: jobDisplayStatus(j), salaryLabel: j.salary || salaryLabel(j.salaryMin, j.salaryMax, j.currency) })),
      totals: { all, live: liveCount },
      pagination: { total, page: pageNum, pages: Math.max(1, Math.ceil(total / limitNum)) },
    });
  } catch (error) {
    console.error('Get Job Listings Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

const toList = (v: unknown): string[] =>
  (Array.isArray(v) ? v : String(v ?? '').split(',')).map((x) => String(x).trim()).filter(Boolean);

/** Validate and normalise the job form. Returns an error message, or the clean fields. */
const readJobBody = (body: any, partial: boolean): { error: string } | { data: Record<string, any> } => {
  const data: Record<string, any> = {};
  const text = (k: string, label: string, required: boolean) => {
    if (body[k] === undefined && partial) return null;
    const v = String(body[k] ?? '').trim();
    if (!v && required) return `${label} is required.`;
    if (v || !partial) data[k] = v;
    return null;
  };
  for (const [k, label] of [['title', 'Job title'], ['company', 'Company'], ['location', 'Location'], ['description', 'Description']] as const) {
    const err = text(k, label, true);
    if (err) return { error: err };
  }
  if (body.category !== undefined || !partial) {
    if (!(JOB_CATEGORIES as readonly string[]).includes(body.category)) return { error: 'Choose a valid category.' };
    data.category = body.category;
  }
  if (body.skills !== undefined || !partial) {
    const skills = toList(body.skills);
    if (!skills.length) return { error: 'Add at least one skill (comma separated) so Job Matcher can match this job.' };
    data.skills = skills;
  }
  if (body.requirements !== undefined) data.requirements = toList(body.requirements);
  if (body.jobType !== undefined && body.jobType !== '') {
    if (!(JOB_TYPES as readonly string[]).includes(body.jobType)) return { error: 'Choose a valid job type.' };
    data.jobType = body.jobType;
  }
  if (body.experienceLevel !== undefined && body.experienceLevel !== '') {
    if (!(EXPERIENCE_LEVELS as readonly string[]).includes(body.experienceLevel)) return { error: 'Choose a valid experience level.' };
    data.experienceLevel = body.experienceLevel;
  }
  if (body.currency !== undefined && body.currency !== '') {
    if (!(CURRENCIES as readonly string[]).includes(body.currency)) return { error: 'Choose a valid currency.' };
    data.currency = body.currency;
  }
  for (const k of ['salaryMin', 'salaryMax'] as const) {
    if (body[k] === undefined) continue;
    const n = body[k] === '' || body[k] === null ? undefined : Number(body[k]);
    if (n !== undefined && (!Number.isFinite(n) || n < 0)) return { error: 'Salary must be a positive number.' };
    data[k] = n;
  }
  if (data.salaryMin && data.salaryMax && data.salaryMin > data.salaryMax) return { error: 'Salary minimum cannot be above the maximum.' };
  if (body.applyUrl !== undefined) {
    const url = String(body.applyUrl).trim();
    if (url && !/^https?:\/\/\S+$/i.test(url)) return { error: 'Apply URL must start with http:// or https://' };
    data.applyUrl = url;
  }
  if (body.deadline !== undefined) {
    if (!body.deadline) data.deadline = undefined;
    else {
      const d = new Date(body.deadline);
      if (Number.isNaN(d.getTime())) return { error: 'Enter a valid application deadline.' };
      data.deadline = d;
    }
  }
  if (body.status !== undefined) {
    if (!['live', 'draft'].includes(body.status)) return { error: 'Status must be live or draft.' };
    data.status = body.status;
  }
  return { data };
};

export const addJobListing = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const parsed = readJobBody(req.body, false);
    if ('error' in parsed) {
      res.status(400).json({ success: false, message: parsed.error });
      return;
    }
    const d = parsed.data;
    d.salary = salaryLabel(d.salaryMin, d.salaryMax, d.currency) || (typeof req.body.salary === 'string' ? req.body.salary.trim() : '');
    const job = await JobListing.create(d);
    await audit(req, 'admin.job_create', { actor: req.user, target: String(job._id), meta: { title: job.title } });
    res.status(201).json({ success: true, job });
  } catch (error) {
    console.error('Add Job Listing Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const editJobListing = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const job = await JobListing.findById(req.params.id);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job listing not found' });
      return;
    }
    const parsed = readJobBody(req.body, true);
    if ('error' in parsed) {
      res.status(400).json({ success: false, message: parsed.error });
      return;
    }
    Object.assign(job, parsed.data);
    if (['salaryMin', 'salaryMax', 'currency'].some((k) => k in parsed.data)) {
      job.salary = salaryLabel(job.salaryMin, job.salaryMax, job.currency);
    }
    const updatedJob = await job.save();
    await audit(req, 'admin.job_update', { actor: req.user, target: String(job._id), meta: { title: job.title } });
    res.json({ success: true, job: updatedJob });
  } catch (error) {
    console.error('Edit Job Listing Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const deleteJobListing = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const job = await JobListing.findByIdAndDelete(req.params.id);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job listing not found' });
      return;
    }
    await audit(req, 'admin.job_delete', { actor: req.user, target: String(job._id), meta: { title: job.title } });
    res.json({ success: true, message: 'Job listing deleted successfully' });
  } catch (error) {
    console.error('Delete Job Listing Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// ─── 7. Session Bookings Management ──────────────────────────────────────────
export const getAdminBookings = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const bookings = await Booking.find().sort({ date: 1, timeSlot: 1 }).limit(500).lean();
    res.json({ success: true, bookings });
  } catch (error: any) {
    console.error('Get Admin Bookings Error:', error);
    res.status(500).json({ success: false, message: 'Server error retrieving bookings' });
  }
};

const changeBookingStatus =
  (from: string[], to: 'upcoming' | 'completed' | 'cancelled', done: string) =>
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const booking = await Booking.findById(req.params.id);
      if (!booking) {
        res.status(404).json({ success: false, message: 'Booking session not found' });
        return;
      }
      if (!from.includes(booking.status)) {
        res.status(400).json({ success: false, message: `This session is already ${booking.status}.` });
        return;
      }
      booking.status = to;
      await booking.save();
      await audit(req, to === 'upcoming' ? 'admin.booking_approve' : to === 'completed' ? 'admin.booking_complete' : 'admin.booking_cancel', { actor: req.user, target: String(booking._id) });
      res.json({ success: true, message: done, booking });
    } catch (error: any) {
      console.error('Booking status error:', error);
      res.status(500).json({ success: false, message: 'Server error updating the booking' });
    }
  };

export const approveBooking = changeBookingStatus(['pending'], 'upcoming', 'Session approved');
export const completeBooking = changeBookingStatus(['upcoming', 'ongoing'], 'completed', 'Session marked as completed');
export const cancelBooking = changeBookingStatus([...ACTIVE_BOOKING_STATUSES], 'cancelled', 'Booking session has been cancelled successfully');
export { SESSION_TYPES };

// ─── 8. Audit log (read-only) ────────────────────────────────────────────────
// GET /api/admin/audit-log?event=auth.login&outcome=failure&page=1&limit=50
export const getAuditLog = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const filter: Record<string, unknown> = {};
    // Exact matches only, from plain strings: nothing from the query string is ever used as a database operator or pattern.
    if (typeof req.query.event === 'string' && req.query.event) filter.event = req.query.event.slice(0, 60);
    const outcome = oneOf(req.query.outcome, ['success', 'failure', 'blocked', 'denied'] as const);
    if (outcome) filter.outcome = outcome;
    const page = int(req.query.page, 1, 10000) ?? 1;
    const limit = int(req.query.limit, 1, 100) ?? 50;
    const [entries, total] = await Promise.all([
      AuditLog.find(filter).sort({ at: -1 }).skip((page - 1) * limit).limit(limit).populate('actor', 'name email userRole').lean(),
      AuditLog.countDocuments(filter),
    ]);
    res.json({ success: true, total, page, pages: Math.max(1, Math.ceil(total / limit)), entries });
  } catch (error) {
    console.error('Get Audit Log Error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};
