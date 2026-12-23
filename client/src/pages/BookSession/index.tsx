import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import PublicFrame from '../../components/Light/PublicFrame';
import { bookingService } from '../../services/bookingService';

const TIME_SLOTS = ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM', '04:00 PM'];

const SESSION_TYPES = ['Career Guidance', 'Resume Review', 'Mock Interview', 'LinkedIn Profile Review'];

const LEVELS = [
  'Student',
  'Fresh graduate',
  '1-3 years of experience',
  '3-7 years of experience',
  '7+ years of experience',
  'Switching careers',
];

interface PrefillState {
  name?: string;
  email?: string;
  businessSize?: string;
  challenges?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const toDateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const BookSession: React.FC = () => {
  const prefill = ((useLocation().state as PrefillState | null) ?? {}) as PrefillState;

  const [name, setName] = useState(prefill.name ?? '');
  const [email, setEmail] = useState(prefill.email ?? '');
  const [level, setLevel] = useState(prefill.businessSize ?? '');
  const [sessionType, setSessionType] = useState(SESSION_TYPES[0]);
  const [notes, setNotes] = useState(prefill.challenges ?? '');

  const [viewMonth, setViewMonth] = useState(() => {
    const t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), 1);
  });
  const [dateStr, setDateStr] = useState('');
  const [slot, setSlot] = useState('');
  const [bookedSlots, setBookedSlots] = useState<Array<{ date: string; timeSlot: string }>>([]);
  const [slotsError, setSlotsError] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [touched, setTouched] = useState(false);

  const loadSlots = async () => {
    setSlotsLoading(true);
    setSlotsError(false);
    try {
      const res = await bookingService.getBookedDates();
      setBookedSlots(res.data?.bookedSlots ?? []);
    } catch {
      setSlotsError(true);
    } finally {
      setSlotsLoading(false);
    }
  };
  useEffect(() => {
    loadSlots();
  }, []);

  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);

  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const cells: Array<Date | null> = [];
  for (let i = 0; i < new Date(year, month, 1).getDay(); i++) cells.push(null);
  for (let d = 1; d <= new Date(year, month + 1, 0).getDate(); d++) cells.push(new Date(year, month, d));

  const canGoPrev = viewMonth > new Date(today.getFullYear(), today.getMonth(), 1);
  const isBooked = (d: string, s: string) => bookedSlots.some((b) => b.date === d && b.timeSlot === s);
  const dayFull = (d: string) => TIME_SLOTS.every((s) => isBooked(d, s));

  const nameOk = name.trim().length > 1;
  const emailOk = EMAIL_RE.test(email.trim());
  const ready = nameOk && emailOk && !!dateStr && !!slot;

  const confirm = async () => {
    setTouched(true);
    setError('');
    if (!ready) {
      setError(
        !nameOk || !emailOk
          ? 'Enter your name and a valid email first.'
          : 'Pick a date and a time slot.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await bookingService.createBooking({
        name: name.trim(),
        email: email.trim(),
        sessionType,
        businessSize: level || undefined,
        challenges: notes.trim() || undefined,
        date: dateStr,
        timeSlot: slot,
      });
      if (res.data?.success) setDone(true);
      else setError(res.data?.message || 'Could not book that slot. Please try another.');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Could not reach the server. Please try again in a moment.';
      setError(msg);
      if (err.response?.status === 400) {
        setSlot('');
        loadSlots();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <PublicFrame current="none">
        <main className="bk-wrap bk-done">
          <div className="bk-check" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5 10 17.5 19 7.5" />
            </svg>
          </div>
          <h1>Your session request is saved</h1>
          <p className="bk-lead">
            We've held <strong>{dateStr}</strong> at <strong>{slot}</strong> for you. Meeting details go to{' '}
            <strong className="wrap-any">{email.trim()}</strong> once the session is confirmed.
          </p>
          <dl className="bk-summary">
            <div><dt>Name</dt><dd>{name.trim()}</dd></div>
            <div><dt>Session</dt><dd>{sessionType}</dd></div>
            <div><dt>Date</dt><dd>{dateStr}</dd></div>
            <div><dt>Time</dt><dd>{slot} (PKT)</dd></div>
            {level && <div><dt>Experience</dt><dd>{level}</dd></div>}
            <div><dt>Status</dt><dd>Pending approval</dd></div>
          </dl>
          <div className="bk-actions">
            <Link className="btn" to="/">Back to home</Link>
            <Link className="btn ghost" to="/signup">Try the resume analyzer</Link>
          </div>
        </main>
      </PublicFrame>
    );
  }

  return (
    <PublicFrame current="none">
      <main className="bk-wrap">
        <header className="bk-head">
          <span className="bk-eyebrow">Career session</span>
          <h1>Book a career session</h1>
          <p className="bk-lead">
            A 45-minute video call to go through your resume, your target role and a plan for the next few months.
            Pick a weekday and a time that suits you.
          </p>
        </header>

        <div className="bk-grid">
          <section className="card bk-card" aria-labelledby="bk-you">
            <h3 id="bk-you">1. Your details</h3>
            <div className="field">
              <label htmlFor="bk-name">Full name</label>
              <input id="bk-name" type="text" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name"
                aria-invalid={touched && !nameOk} />
              {touched && !nameOk && <p className="bk-err">Please enter your name.</p>}
            </div>
            <div className="field">
              <label htmlFor="bk-email">Email</label>
              <input id="bk-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email"
                aria-invalid={touched && !emailOk} />
              {touched && !emailOk && <p className="bk-err">Enter a valid email address.</p>}
            </div>
            <div className="field">
              <label htmlFor="bk-type">Session type</label>
              <select id="bk-type" value={sessionType} onChange={(e) => setSessionType(e.target.value)}>
                {SESSION_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bk-level">Experience level <span className="opt">(optional)</span></label>
              <select id="bk-level" value={level} onChange={(e) => setLevel(e.target.value)}>
                <option value="">Select one</option>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
            <div className="field" style={{ marginBottom: 0 }}>
              <label htmlFor="bk-notes">What would you like help with? <span className="opt">(optional)</span></label>
              <textarea id="bk-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)}
                placeholder="Target role, resume questions, interview worries…" />
            </div>
          </section>

          <section className="card bk-card" aria-labelledby="bk-when">
            <h3 id="bk-when">2. Pick a date and time</h3>

            <div className="bk-cal-head">
              <strong>{viewMonth.toLocaleString('default', { month: 'long' })} {year}</strong>
              <div className="bk-cal-nav">
                <button type="button" className="btn ghost small" disabled={!canGoPrev}
                  onClick={() => setViewMonth(new Date(year, month - 1, 1))} aria-label="Previous month">‹</button>
                <button type="button" className="btn ghost small"
                  onClick={() => setViewMonth(new Date(year, month + 1, 1))} aria-label="Next month">›</button>
              </div>
            </div>

            <div className="bk-cal" role="grid" aria-label="Choose a date">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => <span key={d} className="bk-dow">{d}</span>)}
              {cells.map((d, i) => {
                if (!d) return <span key={`e${i}`} />;
                const ds = toDateStr(d);
                const wknd = d.getDay() === 0 || d.getDay() === 6;
                const off = wknd || d < today || dayFull(ds);
                return (
                  <button key={ds} type="button" disabled={off}
                    className={`bk-day${dateStr === ds ? ' on' : ''}`}
                    aria-pressed={dateStr === ds}
                    onClick={() => { setDateStr(ds); setSlot(''); }}>
                    {d.getDate()}
                  </button>
                );
              })}
            </div>
            <p className="bk-note">Weekdays only. Times are in Pakistan Standard Time (PKT).</p>

            {slotsError && (
              <div className="bk-warn" role="alert">
                Couldn't load which slots are taken, so some may already be booked.{' '}
                <button type="button" className="bk-link" onClick={loadSlots}>Retry</button>
              </div>
            )}

            {dateStr ? (
              <div className="bk-slots">
                <h4>Times on {dateStr}</h4>
                <div className="bk-slot-grid">
                  {TIME_SLOTS.map((s) => {
                    const taken = isBooked(dateStr, s);
                    return (
                      <button key={s} type="button" disabled={taken || slotsLoading}
                        className={`bk-slot${slot === s ? ' on' : ''}`}
                        aria-pressed={slot === s}
                        onClick={() => setSlot(s)}>
                        {s}{taken ? ' · taken' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="bk-note" style={{ marginTop: 18 }}>Choose a date to see the open times.</p>
            )}

            {error && <p className="bk-err bk-err-box" role="alert">{error}</p>}

            <button type="button" className="btn bk-confirm" onClick={confirm} disabled={submitting}>
              {submitting ? <><span className="spinner" aria-hidden="true" /> Saving…</> : 'Confirm session'}
            </button>
            {dateStr && slot && <p className="bk-note" style={{ textAlign: 'center', marginTop: 10 }}>{dateStr} · {slot}</p>}
          </section>
        </div>
      </main>
    </PublicFrame>
  );
};

export default BookSession;
