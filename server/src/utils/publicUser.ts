import { IUser } from '../models/User';

/**
 * The only shape of a user that is ever sent to the browser. It is an allow-list: a field added to the
 * database later is NOT exposed until it is added here. Passwords, Stripe ids, reset tokens, session
 * timestamps and payment-failure details never appear.
 */
export const publicUser = (u: IUser | Record<string, any>) => ({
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
  createdAt: u.createdAt,
  lastLoginAt: u.lastLoginAt,
});
