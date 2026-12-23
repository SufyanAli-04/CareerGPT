import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import User, { IUser } from '../models/User';
import { sessionAlive } from '../services/sessionService';
import { audit } from '../services/auditLog';

export interface AuthRequest extends Request {
  user?: IUser;
}

const protect = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  let token: string | undefined;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    res.status(401).json({ message: 'Not authorized, no token provided' });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as { id: string; sid?: string; iat?: number };
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      res.status(401).json({ message: 'Not authorized, user not found' });
      return;
    }

    if (user.suspended) {
      res.status(403).json({ message: 'Not authorized, account is suspended' });
      return;
    }

    if (user.sessionsValidAfter && (decoded.iat ?? 0) * 1000 < user.sessionsValidAfter.getTime()) {
      res.status(401).json({ message: 'Not authorized, session ended. Please sign in again.' });
      return;
    }

    // Tokens carry the id of the login session they belong to. Logging out or revoking that session ends the token at once.
    // (Tokens issued before sessions existed have no id; they are accepted until they expire, at most 7 days.)
    if (decoded.sid && !(await sessionAlive(decoded.sid))) {
      res.status(401).json({ message: 'Not authorized, session ended. Please sign in again.' });
      return;
    }

    (req as any).sessionId = decoded.sid;
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Not authorized, token invalid' });
  }
};

export const admin = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  if (req.user && req.user.userRole === 'Admin') {
    next();
  } else {
    // A signed-in non-admin knocked on an admin door: always worth a record.
    await audit(req, 'authz.admin_denied', { actor: req.user, outcome: 'denied', meta: { path: req.originalUrl.split('?')[0] } });
    res.status(403).json({ message: 'Access denied: admin credentials required' });
  }
};

export default protect;
