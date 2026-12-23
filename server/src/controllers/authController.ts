import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import Chat from '../models/Chat';
import Interview from '../models/Interview';
import Job from '../models/Job';
import Notes from '../models/Notes';
import Resume from '../models/Resume';
import Roadmap from '../models/Roadmap';
import { env } from '../config/env';
import { emailEnabled, sendPasswordResetEmail } from '../services/emailService';

const generateToken = (id: string): string => {
  return jwt.sign({ id }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as any });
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
    const { name, password, userRole } = req.body;
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : req.body.email;

    if (!name || !email || !password) {
      res.status(400).json({ message: 'Please provide all required fields' });
      return;
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      res.status(400).json({ message: 'User already exists with this email' });
      return;
    }

    const nameParts = name.trim().split(/\s+/);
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
      // Only ordinary and guest accounts can be self-registered; Admin is never accepted from the client.
      userRole: userRole === 'Guest' ? 'Guest' : 'User',
      onboardingCompleted: userRole === 'Guest' ? undefined : false,
      lastLoginAt: new Date(),
    });

    res.status(201).json({
      success: true,
      token: generateToken((user._id as unknown) as string),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        currentRole: user.currentRole,
        targetRole: user.targetRole,
        firstName: user.firstName,
        lastName: user.lastName,
        dateOfBirth: user.dateOfBirth,
        phoneNumber: user.phoneNumber,
        userRole: user.userRole,
        country: user.country,
        city: user.city,
        postalCode: user.postalCode,
        language: user.language,
        theme: user.theme,
        plan: user.plan,
        onboardingCompleted: user.onboardingCompleted,
        planRenewsAt: user.planRenewsAt,
      },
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
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : req.body.email;

    if (!email || !password) {
      res.status(400).json({ message: 'Please provide email and password' });
      return;
    }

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
        res.status(401).json({ message: 'Invalid email or password' });
        return;
      }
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

      res.json({
        success: true,
        token: generateToken((adminUser._id as unknown) as string),
        user: {
          _id: adminUser._id,
          name: adminUser.name,
          email: adminUser.email,
          avatar: adminUser.avatar,
          currentRole: adminUser.currentRole,
          targetRole: adminUser.targetRole,
          firstName: adminUser.firstName,
          lastName: adminUser.lastName,
          dateOfBirth: adminUser.dateOfBirth,
          phoneNumber: adminUser.phoneNumber,
          userRole: adminUser.userRole,
          country: adminUser.country,
          city: adminUser.city,
          postalCode: adminUser.postalCode,
          language: adminUser.language,
          theme: adminUser.theme,
          plan: adminUser.plan,
          onboardingCompleted: adminUser.onboardingCompleted,
          planRenewsAt: adminUser.planRenewsAt,
        },
      });
      return;
    }

    const user = await User.findOne({ email });
    // Admin accounts never sign in with a password stored in the database (see the admin block above).
    if (!user || user.userRole === 'Admin' || !(await user.matchPassword(password))) {
      res.status(401).json({ message: 'Invalid email or password' });
      return;
    }

    if (user.suspended) {
      res.status(403).json({ message: 'Your account has been suspended. Please contact support.' });
      return;
    }

    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

    res.json({
      success: true,
      token: generateToken((user._id as unknown) as string),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        currentRole: user.currentRole,
        targetRole: user.targetRole,
        firstName: user.firstName,
        lastName: user.lastName,
        dateOfBirth: user.dateOfBirth,
        phoneNumber: user.phoneNumber,
        userRole: user.userRole,
        country: user.country,
        city: user.city,
        postalCode: user.postalCode,
        language: user.language,
        theme: user.theme,
        plan: user.plan,
        onboardingCompleted: user.onboardingCompleted,
        planRenewsAt: user.planRenewsAt,
      },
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
    res.json({ success: true, user });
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

    if (name !== undefined) user.name = name;
    if (currentRole !== undefined) user.currentRole = currentRole;
    if (targetRole !== undefined) user.targetRole = targetRole;
    if (typeof experienceLevel === 'string') user.experienceLevel = experienceLevel.slice(0, 60);
    if (Array.isArray(goals)) user.goals = goals.filter((g: unknown) => typeof g === 'string').slice(0, 8).map((g: string) => g.slice(0, 60));
    if (avatar !== undefined) user.avatar = avatar;
    if (firstName !== undefined) user.firstName = firstName;
    if (lastName !== undefined) user.lastName = lastName;
    if (dateOfBirth !== undefined) user.dateOfBirth = dateOfBirth;
    if (phoneNumber !== undefined) user.phoneNumber = phoneNumber;
    if (country !== undefined) user.country = country;
    if (city !== undefined) user.city = city;
    if (postalCode !== undefined) user.postalCode = postalCode;
    if (language !== undefined) user.language = language;
    if (theme !== undefined) user.theme = theme;
    // `plan` and `userRole` are deliberately NOT editable here: plans change only via verified
    // Stripe payments, and roles are never self-assignable.
    if (onboardingCompleted === true) user.onboardingCompleted = true;

    const updatedUser = await user.save();
    res.json({
      success: true,
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        avatar: updatedUser.avatar,
        currentRole: updatedUser.currentRole,
        targetRole: updatedUser.targetRole,
        experienceLevel: updatedUser.experienceLevel,
        goals: updatedUser.goals,
        firstName: updatedUser.firstName,
        lastName: updatedUser.lastName,
        dateOfBirth: updatedUser.dateOfBirth,
        phoneNumber: updatedUser.phoneNumber,
        userRole: updatedUser.userRole,
        country: updatedUser.country,
        city: updatedUser.city,
        postalCode: updatedUser.postalCode,
        language: updatedUser.language,
        theme: updatedUser.theme,
        plan: updatedUser.plan,
        onboardingCompleted: updatedUser.onboardingCompleted,
        planRenewsAt: updatedUser.planRenewsAt,
      },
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
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) {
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
    res.json({
      success: true,
      token: generateToken((user._id as unknown) as string), // this device stays signed in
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
    if (typeof token !== 'string' || token.length < 20 || typeof password !== 'string') {
      res.status(400).json({ message: 'This reset link is invalid or has expired.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ message: 'Password must be at least 8 characters.' });
      return;
    }
    const user = await User.findOne({
      passwordResetTokenHash: sha256(token),
      passwordResetExpires: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpires');
    if (!user) {
      res.status(400).json({ message: 'This reset link is invalid or has expired. Request a new one.' });
      return;
    }
    user.password = password; // hashed by the model's pre-save hook
    user.passwordResetTokenHash = undefined; // single use
    user.passwordResetExpires = undefined;
    await user.save();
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
    [Chat, Interview, Job, Notes, Resume, Roadmap].map((m: any) => m.deleteMany({ user: { $in: ids } }))
  );
  await User.deleteMany({ _id: { $in: ids } });
};

// @desc    Start guest mode: a private, throwaway account per visitor (deleted after 24 hours)
// @route   POST /api/auth/guest
// @access  Public
export const guestLogin = async (_req: Request, res: Response): Promise<void> => {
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

    res.status(201).json({
      success: true,
      token: generateToken((user._id as unknown) as string),
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        currentRole: user.currentRole,
        targetRole: user.targetRole,
        firstName: user.firstName,
        lastName: user.lastName,
        dateOfBirth: user.dateOfBirth,
        phoneNumber: user.phoneNumber,
        userRole: user.userRole,
        country: user.country,
        city: user.city,
        postalCode: user.postalCode,
        language: user.language,
        theme: user.theme,
        plan: user.plan,
        onboardingCompleted: user.onboardingCompleted,
        planRenewsAt: user.planRenewsAt,
      },
    });
  } catch (error) {
    sendAuthError(res, error, 'Could not start guest mode');
  }
};
