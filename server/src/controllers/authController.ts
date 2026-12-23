import { Request, Response } from 'express';
import User from '../models/User';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import Chat from '../models/Chat';
import Interview from '../models/Interview';
import Job from '../models/Job';
import Notes from '../models/Notes';
import Resume from '../models/Resume';
import Roadmap from '../models/Roadmap';
import Session from '../models/Session';
import { env } from '../config/env';
import { emailEnabled, sendPasswordResetEmail } from '../services/emailService';
import { clientIp } from '../middleware/rateLimit';
import { publicUser } from '../utils/publicUser';
import { audit } from '../services/auditLog';
import { issueSession, revokeAllForUser, revokeByRefreshToken, rotateSession } from '../services/sessionService';
import { email as cleanEmail, text } from '../utils/validate';
import { clearFailures, countHit, lockedFor, recordFailure } from '../services/attemptLimiter';

// Brute-force limits. 5 wrong passwords lock that email for 15 minutes; 30 wrong passwords from one IP lock that IP.
const ACCOUNT_LIMIT = { max: 5, windowMs: 15 * 60 * 1000, lockMs: 15 * 60 * 1000 };
const IP_LIMIT = { max: 30, windowMs: 15 * 60 * 1000, lockMs: 15 * 60 * 1000 };
const SIGNUP_LIMIT = { max: 10, windowMs: 60 * 60 * 1000 };

const tooMany = (res: Response, seconds: number): void => {
  res.setHeader('Retry-After', String(seconds));
  res.status(429).json({ message: `Too many failed sign-in attempts. Try again in ${Math.max(1, Math.ceil(seconds / 60))} minute${seconds > 60 ? 's' : ''}.` });
};



// Turn a thrown error into the right HTTP response instead of a blanket 500.
const sendAuthError = (res: Response, error: unknown, label: string): void => {
  const err = error as any;
  console.error(`${label}:`, err?.name, err?.message);

  // Mongoose validation (e.g. password shorter than 6 characters)
  if (err?.name === 'ValidationError') {
    const first = Object.values(err.errors || {})[0] as any;
    res.status(400).json({ message: first?.message || 'Invalid input' });
    return;
  }
  // Unique index race: two sign-ups with the same email
  if (err?.code === 11000) {
    res.status(400).json({ message: 'User already exists with this email' });
    return;
  }
  // Database unreachable / timed out: retryable, not a code bug
  if (/ServerSelection|MongoNetwork|MongoTimeout|PoolCleared|Buffering timed out|ECONN|ETIMEDOUT/i.test(`${err?.name} ${err?.message}`)) {
    res.status(503).json({ message: 'Database is temporarily unavailable. Please try again in a moment.' });
    return;
  }
  res.status(500).json({ message: label });
};

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    // Only plain text is accepted. An object here (e.g. {"$ne": null}) would otherwise become a database query.
    const name = text(req.body.name, 100, 1);
    const email = cleanEmail(req.body.email);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!name || !email || !password) {
      res.status(400).json({ message: 'Please provide a name, a valid email and a password.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const wait = await countHit(`signup:ip:${clientIp(req)}`, SIGNUP_LIMIT);
    if (wait > 0) {
      res.setHeader('Retry-After', String(wait));
      res.status(429).json({ message: 'Too many accounts created from this network. Please try again later.' });
      return;
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      res.status(400).json({ message: 'User already exists with this email' });
      return;
    }

    const nameParts = name.split(/\s+/);
    let firstName = '';
    let lastName = '';
    if (nameParts.length === 1) {
      firstName = nameParts[0];
    } else {
      firstName = nameParts[0];
      lastName = nameParts.slice(1).join(' ');
    }

    const user = await User.create({
      name,
      email,
      password,
      firstName,
      lastName,
      // Sign-up always creates an ordinary account. The role is never taken from the request (guests use /auth/guest).
      userRole: 'User',
      onboardingCompleted: false,
      lastLoginAt: new Date(),
    });

    await audit(req, 'auth.register', { actor: user, email: user.email });
    res.status(201).json({
      success: true,
      ...(await issueSession(user, req)),
      user: publicUser(user),
    });
  } catch (error) {
    sendAuthError(res, error, 'Server error during registration');
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { password } = req.body;
    // Only plain text is accepted. An object here (e.g. {"$ne": null}) would otherwise become a database query.
    const email = cleanEmail(req.body.email);

    // A password longer than 128 characters is never valid, so it is refused before any hashing work is done.
    if (!email || typeof password !== 'string' || !password || password.length > 128) {
      res.status(400).json({ message: 'Please provide a valid email and password' });
      return;
    }

    // Brute-force protection. The same rules apply to every email, real or not, so this also reveals nothing about which accounts exist.
    const acctKey = `login:acct:${email}`;
    const ipKey = `login:ip:${clientIp(req)}`;
    const wait = Math.max(await lockedFor(acctKey), await lockedFor(ipKey));
    if (wait > 0) {
      await audit(req, 'auth.login', { email, outcome: 'blocked', meta: { reason: 'too many attempts', waitSeconds: wait } });
      tooMany(res, wait);
      return;
    }
    const failed = async () => {
      await Promise.all([recordFailure(acctKey, ACCOUNT_LIMIT), recordFailure(ipKey, IP_LIMIT)]);
      await audit(req, 'auth.login', { email, outcome: 'failure', meta: { reason: 'wrong email or password' } });
      res.status(401).json({ message: 'Invalid email or password' });
    };

    // Admin sign-in: checked against ADMIN_EMAIL + ADMIN_PASSWORD_HASH from the backend environment.
    // There is no admin password in the code. If either variable is unset, admin sign-in is simply off.
    if (env.ADMIN_EMAIL && email === env.ADMIN_EMAIL) {
      let adminUser = await User.findOne({ email });
      // Once the admin has changed their password in the app, that password is the one that counts.
      // Until then the environment hash is used, so a fresh deployment can always be signed into.
      const ok = adminUser?.passwordChangedAt
        ? await adminUser.matchPassword(String(password))
        : env.ADMIN_PASSWORD_HASH ? await bcrypt.compare(String(password), env.ADMIN_PASSWORD_HASH) : false;
      if (!ok) {
        await failed();
        return;
      }
      await clearFailures(acctKey);
      if (!adminUser) {
        adminUser = await User.create({
          name: 'Admin',
          email,
          // Never used to sign in: admin accounts can only sign in through the environment credentials above.
          password: crypto.randomBytes(32).toString('hex'),
          userRole: 'Admin',
          plan: 'premium',
          firstName: 'Admin',
          lastName: '',
        });
      } else if (adminUser.userRole !== 'Admin') {
        adminUser.userRole = 'Admin';
        await adminUser.save();
      }
      adminUser.lastLoginAt = new Date();
      await adminUser.save();
      await audit(req, 'auth.login', { actor: adminUser, email, meta: { admin: true } });

      res.json({
        success: true,
        ...(await issueSession(adminUser, req)),
        user: publicUser(adminUser),
      });
      return;
    }

    const user = await User.findOne({ email });
    // Admin accounts never sign in with a password stored in the database (see the admin block above).
    if (!user || user.userRole === 'Admin' || !(await user.matchPassword(password))) {
      await failed();
      return;
    }
    await clearFailures(acctKey);

    if (user.suspended) {
      await audit(req, 'auth.login', { actor: user, email, outcome: 'denied', meta: { reason: 'account suspended' } });
      res.status(403).json({ message: 'Your account has been suspended. Please contact support.' });
      return;
    }

    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
    await audit(req, 'auth.login', { actor: user, email });

    res.json({
      success: true,
      ...(await issueSession(user, req)),
      user: publicUser(user),
    });
  } catch (error) {
    sendAuthError(res, error, 'Server error during login');
  }
};

// @desc    Get current logged-in user
// @route   GET /api/auth/me
// @access  Protected
export const getMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById((req as any).user._id).select('-password');
    res.json({ success: true, user: user ? publicUser(user) : null });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Protected
export const updateProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById((req as any).user._id);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }

    const {
      name,
      currentRole,
      targetRole,
      experienceLevel,
      goals,
      avatar,
      firstName,
      lastName,
      dateOfBirth,
      phoneNumber,
      country,
      city,
      postalCode,
      language,
      theme,
      onboardingCompleted,
    } = req.body;

    // Free-text profile fields must be plain text of a sensible size (no objects, no megabyte strings).
    const text = (v: unknown, max = 200): string | undefined => (typeof v === 'string' ? v.slice(0, max) : undefined);
    if (text(name, 120) !== undefined) user.name = text(name, 120) as string;
    if (text(currentRole) !== undefined) user.currentRole = text(currentRole) as string;
    if (text(targetRole) !== undefined) user.targetRole = text(targetRole) as string;
    if (typeof experienceLevel === 'string') user.experienceLevel = experienceLevel.slice(0, 60);
    if (Array.isArray(goals)) user.goals = goals.filter((g: unknown) => typeof g === 'string').slice(0, 8).map((g: string) => g.slice(0, 60));
    if (avatar !== undefined) {
      // The profile picture is a small image sent as a data URL (the app allows up to 2 MB). Anything else is refused,
      // not cut short, so a picture is never saved half-broken and arbitrary links or scripts cannot be stored here.
      const ok = avatar === '' || (typeof avatar === 'string' && avatar.length <= 3_000_000 && /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(avatar));
      if (!ok) {
        res.status(400).json({ message: 'Profile picture must be a PNG, JPG, GIF or WebP image under 2 MB.' });
        return;
      }
      user.avatar = avatar;
    }
    if (text(firstName, 80) !== undefined) user.firstName = text(firstName, 80) as string;
    if (text(lastName, 80) !== undefined) user.lastName = text(lastName, 80) as string;
    if (typeof dateOfBirth === 'string' || dateOfBirth instanceof Date) user.dateOfBirth = dateOfBirth as any;
    if (text(phoneNumber, 40) !== undefined) user.phoneNumber = text(phoneNumber, 40) as string;
    if (text(country, 80) !== undefined) user.country = text(country, 80) as string;
    if (text(city, 80) !== undefined) user.city = text(city, 80) as string;
    if (text(postalCode, 20) !== undefined) user.postalCode = text(postalCode, 20) as string;
    if (text(language, 40) !== undefined) user.language = text(language, 40) as string;
    if (text(theme, 20) !== undefined) user.theme = text(theme, 20) as string;
    // `plan` and `userRole` are deliberately NOT editable here: plans change only via verified
    // Stripe payments, and roles are never self-assignable.
    if (onboardingCompleted === true) user.onboardingCompleted = true;

    const updatedUser = await user.save();
    res.json({
      success: true,
      user: publicUser(updatedUser),
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─── Change password / sign out everywhere ────────────────────────────────────

// Whole seconds, because a JWT's iat is in seconds: a token issued right after this moment stays valid.
const nowToSecond = () => new Date(Math.floor(Date.now() / 1000) * 1000);

// @desc    Change the signed-in user's password (current password required)
// @route   PUT /api/auth/change-password
// @access  Protected
export const changePassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { currentPassword, newPassword } = req.body ?? {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword || currentPassword.length > 128) {
      res.status(400).json({ message: 'Enter your current password and a new password.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ message: 'The new password must be at least 8 characters.' });
      return;
    }
    if (newPassword.length > 128) {
      res.status(400).json({ message: 'The new password is too long.' });
      return;
    }
    const user = await User.findById((req as any).user._id);
    if (!user) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    if (user.userRole === 'Guest') {
      res.status(403).json({ message: 'Guest accounts have no password to change.' });
      return;
    }
    // An admin who has never changed their password in the app still signs in with the environment hash.
    const adminOnEnvPassword = user.userRole === 'Admin' && !user.passwordChangedAt;
    const currentOk = adminOnEnvPassword
      ? (env.ADMIN_PASSWORD_HASH ? await bcrypt.compare(currentPassword, env.ADMIN_PASSWORD_HASH) : false)
      : await user.matchPassword(currentPassword);
    if (!currentOk) {
      await audit(req, 'auth.password_change', { actor: user, outcome: 'failure', meta: { reason: 'wrong current password' } });
      res.status(400).json({ message: 'Your current password is not correct.' });
      return;
    }
    if (newPassword === currentPassword) {
      res.status(400).json({ message: 'Choose a new password that is different from the current one.' });
      return;
    }
    user.password = newPassword; // hashed by the model's pre-save hook
    user.passwordChangedAt = new Date();
    user.sessionsValidAfter = nowToSecond(); // every other device is signed out
    await user.save();
    await revokeAllForUser(user._id);
    await audit(req, 'auth.password_change', { actor: user, meta: { otherSessionsEnded: true } });
    res.json({
      success: true,
      ...(await issueSession(user, req)), // a brand-new session for this device only
      message: 'Password updated. Other devices have been signed out.',
    });
  } catch (error) {
    sendAuthError(res, error, 'Change password');
  }
};

// @desc    Sign out of every device (all existing tokens stop working)
// @route   POST /api/auth/logout-all
// @access  Protected
export const logoutAll = async (req: Request, res: Response): Promise<void> => {
  try {
    await User.updateOne({ _id: (req as any).user._id }, { $set: { sessionsValidAfter: nowToSecond() } });
    await revokeAllForUser((req as any).user._id);
    await audit(req, 'session.logout_all', { actor: (req as any).user });
    res.json({ success: true, message: 'Signed out everywhere.' });
  } catch (error) {
    sendAuthError(res, error, 'Sign out everywhere');
  }
};

// ─── Password reset ───────────────────────────────────────────────────────────

const RESET_TTL_MS = 30 * 60 * 1000;      // a reset link works for 30 minutes
const RESET_COOLDOWN_MS = 60 * 1000;      // at most one reset email per account per minute
const GENERIC_RESET_MESSAGE = 'If an account exists for that email, a reset link is on its way.';
const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

// @desc    Can this server send reset emails? (lets the UI fall back to the contact form instead of faking it)
// @route   GET /api/auth/reset-status
export const resetStatus = (_req: Request, res: Response): void => {
  res.json({ emailEnabled: emailEnabled() });
};

// @desc    Email a single-use, expiring reset link. Always answers the same way, so it never reveals which emails exist.
// @route   POST /api/auth/forgot-password
export const forgotPassword = async (req: Request, res: Response): Promise<void> => {
  if (!emailEnabled()) {
    res.status(503).json({ code: 'EMAIL_NOT_CONFIGURED', message: 'Password reset by email is not available yet. Please contact us instead.' });
    return;
  }
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (email && email.length <= 254 && /^\S+@\S+\.\S+$/.test(email)) {
      const user = await User.findOne({ email }).select('+passwordResetRequestedAt');
      // Kept in the log only: the visitor always gets the same answer, so this never reveals which emails exist.
      await audit(req, 'auth.password_reset_request', { email, actor: user, meta: { accountFound: !!user } });
      // Shared guest/demo accounts and suspended accounts never get reset links.
      if (user && user.userRole !== 'Guest' && user.userRole !== 'Admin' && !user.suspended) {
        const last = user.passwordResetRequestedAt?.getTime() || 0;
        if (Date.now() - last >= RESET_COOLDOWN_MS) {
          const token = crypto.randomBytes(32).toString('hex');
          user.passwordResetTokenHash = sha256(token);
          user.passwordResetExpires = new Date(Date.now() + RESET_TTL_MS);
          user.passwordResetRequestedAt = new Date();
          await user.save();
          const base = env.CLIENT_URL.split(',')[0].trim().replace(/\/$/, '');
          try {
            await sendPasswordResetEmail(user.email, user.name, `${base}/reset-password?token=${token}`);
          } catch (mailErr) {
            // Invalidate the unusable token, log the real reason, but keep the generic answer for the visitor.
            console.error('Reset email failed to send:', (mailErr as Error).message);
            user.passwordResetTokenHash = undefined;
            user.passwordResetExpires = undefined;
            await user.save();
          }
        }
      }
    }
    res.json({ success: true, message: GENERIC_RESET_MESSAGE });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.json({ success: true, message: GENERIC_RESET_MESSAGE });
  }
};

// @desc    Set a new password with a valid reset token (single use)
// @route   POST /api/auth/reset-password
export const resetPassword = async (req: Request, res: Response): Promise<void> => {
  try {
    const { token, password } = req.body;
    if (typeof token !== 'string' || token.length < 20 || token.length > 200 || typeof password !== 'string') {
      res.status(400).json({ message: 'This reset link is invalid or has expired.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ message: 'Password must be between 8 and 128 characters.' });
      return;
    }
    const user = await User.findOne({
      passwordResetTokenHash: sha256(token),
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpires');
    if (!user) {
      await audit(req, 'auth.password_reset', { outcome: 'failure', meta: { reason: 'invalid or expired link' } });
      res.status(400).json({ message: 'This reset link is invalid or has expired. Request a new one.' });
      return;
    }
    user.password = password; // hashed by the model's pre-save hook
    user.passwordResetTokenHash = undefined; // single use
    user.passwordResetExpires = undefined;
    user.sessionsValidAfter = nowToSecond();
    await user.save();
    await revokeAllForUser(user._id); // whoever knew the old password is signed out everywhere
    await audit(req, 'auth.password_reset', { actor: user, email: user.email });
    res.json({ success: true, message: 'Your password has been updated. You can sign in now.' });
  } catch (error) {
    sendAuthError(res, error, 'Reset password');
  }
};

const GUEST_TTL_MS = 24 * 60 * 60 * 1000;

/** Remove expired guest accounts together with everything they created. Runs opportunistically, a few at a time. */
const purgeExpiredGuests = async (): Promise<void> => {
  const expired = await User.find({ userRole: 'Guest', guestExpiresAt: { $lt: new Date() } }).select('_id').limit(25);
  if (!expired.length) return;
  const ids = expired.map((u) => u._id);
  await Promise.all(
    [Chat, Interview, Job, Notes, Resume, Roadmap, Session].map((m: any) => m.deleteMany({ user: { $in: ids } }))
  );
  await User.deleteMany({ _id: { $in: ids } });
};

// @desc    Start guest mode: a private, throwaway account per visitor (deleted after 24 hours)
// @route   POST /api/auth/guest
// @access  Public
export const guestLogin = async (req: Request, res: Response): Promise<void> => {
  try {
    purgeExpiredGuests().catch((e) => console.error('Guest cleanup error:', e));

    const id = crypto.randomBytes(8).toString('hex');
    const user = await User.create({
      name: 'Guest User',
      firstName: 'Guest',
      lastName: 'User',
      email: `guest-${id}@guest.careergpt.app`,
      password: crypto.randomBytes(24).toString('hex'),
      userRole: 'Guest',
      guestExpiresAt: new Date(Date.now() + GUEST_TTL_MS),
    });

    await audit(req, 'auth.guest_start', { actor: user });
    res.status(201).json({
      success: true,
      ...(await issueSession(user, req)),
      user: publicUser(user),
    });
  } catch (error) {
    sendAuthError(res, error, 'Could not start guest mode');
  }
};

// @desc    Swap a refresh token for a new access token + a new refresh token (the old refresh token stops working)
// @route   POST /api/auth/refresh
// @access  Public (the refresh token is the credential)
export const refresh = async (req: Request, res: Response): Promise<void> => {
  try {
    const refreshToken = typeof req.body.refreshToken === 'string' && req.body.refreshToken.length <= 200 ? req.body.refreshToken : '';
    if (!refreshToken) {
      res.status(401).json({ message: 'Please sign in again.' });
      return;
    }
    const result = await rotateSession(refreshToken, req);
    if (!result.ok) {
      // A refresh token that was already used came back: the session is ended on purpose. Worth a record, as it can mean theft.
      if (result.reason === 'reuse') await audit(req, 'session.refresh_reuse', { outcome: 'denied', meta: { action: 'session ended' } });
      res.status(401).json({ message: 'Your session has ended. Please sign in again.' });
      return;
    }
    res.json({ success: true, ...result.tokens, user: publicUser(result.user) });
  } catch (error) {
    sendAuthError(res, error, 'Could not refresh the session');
  }
};

// @desc    Sign out this device: its session ends on the server right away
// @route   POST /api/auth/logout
// @access  Public (the refresh token identifies the session; the answer is always the same)
export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    if (typeof req.body.refreshToken === 'string' && req.body.refreshToken.length <= 200) await revokeByRefreshToken(req.body.refreshToken);
    await audit(req, 'session.logout');
    res.json({ success: true });
  } catch (error) {
    sendAuthError(res, error, 'Sign out');
  }
};
