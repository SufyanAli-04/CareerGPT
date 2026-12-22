import { Resend } from 'resend';
import { env } from '../config/env';

/** Email is only "enabled" when both the Resend key and a verified sender are configured. */
export const emailEnabled = (): boolean => Boolean(env.RESEND_API_KEY && env.MAIL_FROM);

export const sendPasswordResetEmail = async (to: string, name: string, link: string): Promise<void> => {
  if (!emailEnabled()) throw new Error('Email is not configured');
  const resend = new Resend(env.RESEND_API_KEY);
  const safeName = (name || 'there').replace(/[<>&"]/g, '');
  const { error } = await resend.emails.send({
    from: env.MAIL_FROM,
    to,
    subject: 'Reset your CareerGPT password',
    text: `Hi ${safeName},\n\nUse this link to choose a new CareerGPT password. It works once and expires in 30 minutes:\n\n${link}\n\nIf you didn't ask for this, you can ignore this email. Your password won't change.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#17201e">
      <h2 style="margin:0 0 12px">Reset your password</h2>
      <p>Hi ${safeName},</p>
      <p>Use the button below to choose a new CareerGPT password. The link works once and expires in 30 minutes.</p>
      <p style="margin:24px 0"><a href="${link}" style="background:#0c6b5e;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">Choose a new password</a></p>
      <p style="color:#5f6b67;font-size:13px">If the button doesn't work, paste this into your browser:<br>${link}</p>
      <p style="color:#5f6b67;font-size:13px">If you didn't ask for this, ignore this email. Your password won't change.</p>
    </div>`,
  });
  if (error) throw new Error(error.message || 'Email provider rejected the message');
};
