import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  TrendingUp,
  Clock3,
  DollarSign,
  Users,
  Target,
  Star,
  Phone,
  MapPin,
  ArrowRight,
  FileText,
  Search,
  BookOpen,
  MessageSquare,
  Mail,
  User,
  Plus,
} from 'lucide-react';
import { errorToast } from '../../utils/toast';
import './landing.css';

/* ---------- data ---------- */

const NAV = [
  { href: '#product', label: 'Product' },
  { href: '#how', label: 'How it works' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#faq', label: 'FAQ' },
  { href: '#contact', label: 'Contact' },
];

const SCORE = 82;
const METRICS = [
  { label: 'ATS keyword match', value: 74, warn: true },
  { label: 'Impact & measurable results', value: 81 },
  { label: 'Formatting & readability', value: 92 },
  { label: 'Skills relevance', value: 78, warn: true },
];
const SAMPLE_METRICS = [...METRICS, { label: 'Clarity & length', value: 85 }];

const CHECKS = ['ATS keywords', 'Impact & metrics', 'Formatting', 'Skills match', 'Clarity & length', 'Missing sections'];

const FEATURES = [
  { id: 'ats', title: 'ATS analysis', blurb: 'See which required keywords are present, weak, or missing entirely.' },
  { id: 'roadmap', title: 'Skill-gap roadmap', blurb: 'A week-by-week plan for the skills the role asks for and you don’t have yet.' },
  { id: 'interview', title: 'Interview prep', blurb: 'Likely questions for your target role, with what a strong answer covers.' },
  { id: 'chatbot', title: 'Career chatbot', blurb: 'Ask career questions any time and get advice tailored to your role and goals.' },
] as const;

const KEYWORDS = [
  { k: 'React.js', s: 'found', where: 'Skills + 3 roles' },
  { k: 'Next.js', s: 'found', where: 'Skills + projects' },
  { k: 'TypeScript', s: 'missing', where: 'Skills section' },
  { k: 'REST APIs', s: 'weak', where: 'Mentioned once, no detail' },
  { k: 'CI/CD', s: 'missing', where: 'Current role bullets' },
  { k: 'Tailwind CSS', s: 'found', where: 'Skills + projects' },
] as const;

const ROADMAP = [
  { week: 'Week 1', title: 'React depth', body: 'Hooks patterns, performance profiling, and rendering behavior interviewers actually ask about.', state: 'done' },
  { week: 'Week 2', title: 'Testing fundamentals', body: 'Unit tests with Vitest and component tests — the most common gap in frontend job posts.', state: 'now' },
  { week: 'Week 3', title: 'CI/CD basics', body: 'GitHub Actions pipelines: build, test, and deploy on every pull request.', state: '' },
  { week: 'Week 4', title: 'Frontend system design', body: 'Structuring large apps, state decisions, and explaining trade-offs clearly.', state: '' },
];

const QUESTIONS = [
  { tag: 'Technical', level: 'Medium', q: 'How do you decide between server components and client components in Next.js?', hint: 'A strong answer covers data fetching, bundle size, and where interactivity actually lives.' },
  { tag: 'Experience', level: 'Common', q: 'Tell me about a performance problem you found and fixed.', hint: 'Use a real example from your projects: what was slow, how you measured it, what changed.' },
  { tag: 'Technical', level: 'Medium', q: 'How does your frontend handle one backend service going down?', hint: 'Error states per service, retries, and graceful degradation — not one global spinner.' },
];

const FIXES = [
  { pri: 'high', label: 'High', title: 'Add TypeScript to your skills section', body: 'The posting lists it as required and your projects use it — but the word never appears on your resume.', pts: '+6 pts' },
  { pri: 'high', label: 'High', title: 'Quantify two bullet points', body: '“Improved page performance” reads as a claim. “Cut load time from 3.8s to 1.4s” reads as evidence.', pts: '+4 pts' },
  { pri: 'med', label: 'Medium', title: 'Mention CI/CD in your current role', body: 'Required by the posting. If you deploy through a pipeline, one line about it closes the gap.', pts: '+3 pts' },
  { pri: 'low', label: 'Low', title: 'Shorten your summary to three lines', body: 'Recruiters scan. Your strongest material is in your experience section — get them there faster.', pts: '+1 pt' },
];

const PLANS = [
  {
    name: 'Free',
    desc: 'For checking one resume against one role.',
    price: '$0',
    per: 'forever',
    features: [
      'Basic resume scan and score',
      'Limited ATS keyword suggestions',
      '3 job matches per week',
      '2 mock interview sessions per month',
      'Starter career roadmap view',
    ],
    cta: 'Start free',
    primary: false,
  },
  {
    name: 'Advance',
    desc: 'Essential AI tools to improve your resume, prepare for interviews, and apply smarter.',
    price: '$19',
    per: '/ month',
    features: [
      'AI resume score and ATS feedback',
      'Job role matching suggestions',
      'Basic mock interview practice',
      'Career chatbot guidance',
      'Weekly learning plan generator',
      'Progress tracking dashboard',
    ],
    cta: 'Start with Advance',
    primary: false,
  },
  {
    name: 'Pro',
    badge: 'For active job hunts',
    desc: 'Advanced coaching for job switchers and placement-focused candidates.',
    price: '$49',
    per: '/ month',
    features: [
      'Everything in Advance',
      'Advanced interview simulator (tech + HR)',
      'Role-based skill-gap analysis',
      'Smart answer feedback and scoring',
      'Application tracker with insights',
      'Priority support',
    ],
    cta: 'Start with Pro',
    primary: true,
  },
];

const BENEFITS = [
  { icon: TrendingUp, title: 'Exponential Growth', body: 'Scale your job search without scaling the effort — one resume, many roles, re-scored in seconds.', metric: '300% Average ROI' },
  { icon: Clock3, title: 'Time Savings', body: 'Automate repetitive resume tweaks and free up your time for networking and interviews.', metric: '40+ Hours/Week Saved' },
  { icon: DollarSign, title: 'Cost Reduction', body: 'Get coaching-level feedback at a fraction of the price of a career consultant.', metric: '60% Cost Reduction' },
  { icon: Users, title: 'Better Candidate Experience', body: 'Personalized, 24/7 guidance that adapts to your role, level and goals.', metric: '95% Satisfaction Rate' },
  { icon: Target, title: 'Data-Driven Decisions', body: 'Make informed choices based on AI-powered insights and skill-gap analytics.', metric: '85% Accuracy Improvement' },
  { icon: Check, title: 'Competitive Advantage', body: 'Stay ahead of other applicants with ATS-ready resumes and sharper interview answers.', metric: '2x Faster Implementation' },
];

const TESTIMONIALS = [
  { quote: 'CareerGPT transformed our hiring and career preparation workflows completely. We went from handling 50 candidate guidance queries per day to 500, with better response times and higher satisfaction rates.', name: 'Sarah Mitchell', role: 'CEO, TechStart Solutions', initials: 'SM' },
  { quote: 'The automation tools saved us 40 hours per week. We redirected that time into growth strategies and saw a 300% increase in revenue within 6 months.', name: 'Michael Chen', role: 'Founder, E-commerce Plus', initials: 'MC' },
  { quote: 'The predictive analytics helped us identify new market opportunities we never would have discovered. Our conversion rates improved by 85%.', name: 'Emily Rodriguez', role: 'Marketing Director, GrowthCo', initials: 'ER' },
  { quote: 'Implementation was seamless and the ROI was immediate. The AI solutions paid for themselves within the first month through cost savings alone.', name: 'David Thompson', role: 'Operations Manager, LogiFlow', initials: 'DT' },
  { quote: 'As a small business, I thought AI was out of reach. CareerGPT made it accessible and affordable. Now I compete with much larger companies.', name: 'Lisa Park', role: 'Small Business Owner', initials: 'LP' },
  { quote: 'The security features give us peace of mind. We can focus on innovation knowing our data and customers are protected by cutting-edge AI.', name: 'James Wilson', role: 'CTO, InnovateLab', initials: 'JW' },
];

const CONTACT_POINTS = [
  'Resume optimization and ATS improvement',
  'Target-role interview preparation workflow',
  'Personalized roadmap with weekly milestones',
  'Career chatbot support whenever you need it',
  'Any query about any AI tool',
];

const FAQS = [
  { q: 'Is my resume data private?', a: 'Yes. Your resume is used only to generate your report. It is never sold or shared with employers, and you can delete your files and reports from your account at any time — deletion is permanent.' },
  { q: 'Which file formats are supported?', a: 'PDF and DOCX, up to 5 MB. Upload the exact file you send to employers — if a section fails to parse here, it likely fails in an employer’s system too, and the report will tell you which part.' },
  { q: 'How is the score calculated?', a: 'Your resume is compared against the job description you provide across five categories: ATS keyword match, impact and measurable results, formatting, skills relevance, and clarity. The overall score is a weighted average, and every category shows its own breakdown so you can see exactly what pulled it up or down.' },
  { q: 'Can I use it for multiple roles?', a: 'Yes — and you should. A resume that scores 82 for one role might score 64 for another, because the required keywords differ. The free plan is limited; paid plans let you run more roles and re-score after every edit.' },
  { q: 'Will this guarantee me interviews?', a: 'No tool can honestly promise that. What CareerGPT does is remove the avoidable reasons resumes get filtered out — missing keywords, unparseable formatting, claims without evidence — so your actual experience gets read by a person.' },
];

/* ---------- helpers ---------- */

const RING_R = 54;
const RING_C = 2 * Math.PI * RING_R;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True once the element has scrolled into view (immediately when motion is reduced). */
function useInView<T extends Element>(threshold = 0.25) {
  const ref = React.useRef<T>(null);
  const [seen, setSeen] = React.useState(false);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold]);
  return [ref, seen] as const;
}

const Metric: React.FC<{ label: string; value: number; warn?: boolean; show: boolean }> = ({ label, value, warn, show }) => (
  <div className="metric">
    <div className="metric-top"><span>{label}</span><b>{value}%</b></div>
    <div className={`bar${warn ? ' warn' : ''}`}><i style={{ width: show ? `${value}%` : 0 }} /></div>
  </div>
);

const Tick: React.FC<{ size?: number }> = ({ size = 15 }) => <Check size={size} strokeWidth={2.6} />;

const Cursor: React.FC = () => {
  const dot = React.useRef<HTMLDivElement>(null);
  const ring = React.useRef<HTMLDivElement>(null);
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;
    let x = 0, y = 0, rx = 0, ry = 0, raf = 0;
    const mv = (e: MouseEvent) => {
      x = e.clientX; y = e.clientY;
      if (!on) { rx = x; ry = y; setOn(true); }
      if (dot.current) dot.current.style.transform = `translate(${x}px,${y}px)`;
      ring.current?.classList.toggle('h', !!(e.target as Element).closest?.('a,button,input,textarea,select'));
    };
    const loop = () => {
      rx += (x - rx) * 0.15; ry += (y - ry) * 0.15;
      if (ring.current) ring.current.style.transform = `translate(${rx}px,${ry}px)`;
      raf = requestAnimationFrame(loop);
    };
    const leave = () => setOn(false);
    window.addEventListener('mousemove', mv);
    document.documentElement.addEventListener('mouseleave', leave);
    loop();
    return () => {
      window.removeEventListener('mousemove', mv);
      document.documentElement.removeEventListener('mouseleave', leave);
      cancelAnimationFrame(raf);
    };
  }, [on]);
  return (
    <>
      <div className={`cur-ring${on ? ' on' : ''}`} ref={ring} />
      <div className={`cur-dot${on ? ' on' : ''}`} ref={dot} />
    </>
  );
};

const Wordmark: React.FC = () => (
  <Link className="wordmark" to="/" aria-label="CareerGPT home">
    <span className="mark">C</span>
    <span>Career<span className="gpt">GPT</span></span>
  </Link>
);

/* ---------- page ---------- */

const Landing: React.FC = () => {
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [tab, setTab] = React.useState<(typeof FEATURES)[number]['id']>('ats');
  const navigate = useNavigate();
  const [booking, setBooking] = React.useState({ name: '', email: '', company: '', businessSize: '', challenges: '' });
  const setField = (k: keyof typeof booking) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setBooking((b) => ({ ...b, [k]: e.target.value }));
  const submitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking.name || !booking.email) {
      errorToast('Please enter your Name and Email Address');
      return;
    }
    navigate('/book-session', { state: booking });
  };
  const [openFaq, setOpenFaq] = React.useState<number | null>(null);

  const [dashRef, dashSeen] = useInView<HTMLDivElement>();
  const [reportRef, reportSeen] = useInView<HTMLDivElement>();

  const [score, setScore] = React.useState(0);
  React.useEffect(() => {
    if (!dashSeen) return;
    if (prefersReducedMotion()) {
      setScore(SCORE);
      return;
    }
    let raf = 0;
    let start: number | null = null;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min((ts - start) / 750, 1);
      setScore(Math.round(SCORE * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [dashSeen]);

  const closeMenu = () => setMenuOpen(false);

  const progRef = React.useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const f = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (progRef.current) progRef.current.style.transform = `scaleX(${h > 0 ? Math.min(1, window.scrollY / h) : 0})`;
      setScrolled(window.scrollY > 40);
    };
    f();
    window.addEventListener('scroll', f, { passive: true });
    window.addEventListener('resize', f);
    return () => {
      window.removeEventListener('scroll', f);
      window.removeEventListener('resize', f);
    };
  }, []);

  return (
    <div className="lp" id="top">
      <Cursor />
      <div className="prog" ref={progRef} aria-hidden="true" />
      <nav className={`topnav${scrolled ? ' s' : ''}`} aria-label="Main">
        <div className="bar">
          <Wordmark />
          <div className="links">
            {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
          </div>
          <div className="nav-right">
            <Link className="btn btn-ghost btn-nav" to="/login">Sign in</Link>
            <Link className="btn btn-primary btn-nav" to="/signup">Analyze my resume</Link>
            <button
              className={`burger${menuOpen ? ' o' : ''}`}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            ><i /><i /></button>
          </div>
        </div>
        <div className={`menu${menuOpen ? ' o' : ''}`} onClick={closeMenu}>
          {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
          <Link to="/login">Sign in</Link>
          <Link to="/signup">Analyze my resume</Link>
        </div>
      </nav>

      <main>
        {/* Hero */}
        <div className="hero">
          <div className="wrap hero-grid">
            <div>
              <span className="eyebrow"><i />Resume analysis for job seekers</span>
              <h1>Know exactly why your resume isn’t getting <em>interviews.</em></h1>
              <p className="lede">
                Upload your resume and the job you want. CareerGPT scores it the way applicant tracking systems do,
                shows the keywords you’re missing, and gives you a concrete list of fixes — in minutes, not guesswork.
              </p>
              <div className="cta-row">
                <Link className="btn btn-primary btn-lg" to="/signup">Analyze my resume free</Link>
                <a className="btn btn-outline btn-lg" href="#sample">See a sample report</a>
              </div>
              <p className="cta-note">
                <Check size={15} strokeWidth={2.4} color="#0c6b5d" />
                Free first analysis. No credit card required.
              </p>
              <div className="hero-facts">
                <div><b>PDF &amp; DOCX</b><span>Formats supported</span></div>
                <div><b>~2 minutes</b><span>From upload to report</span></div>
                <div><b>Delete anytime</b><span>Your files stay yours</span></div>
              </div>
            </div>

            {/* Product dashboard mockup */}
            <div
              ref={dashRef}
              className="dash"
              role="img"
              aria-label="CareerGPT dashboard showing a resume score of 82 out of 100, ATS match details, missing keywords and next steps"
            >
              <div className="dash-bar">
                <span className="dots"><i /><i /><i /></span>
                <span className="dash-url">app.careergpt.io/report</span>
              </div>
              <div className="dash-body">
                <aside className="dash-side">
                  <p className="side-label">Workspace</p>
                  <div className="side-item active"><FileText size={15} />Resume report</div>
                  <div className="side-item"><Search size={15} />ATS keywords <span className="count">3</span></div>
                  <div className="side-item"><BookOpen size={15} />Skill roadmap</div>
                  <div className="side-item"><MessageSquare size={15} />Interview prep</div>
                  <p className="side-label">Documents</p>
                  <div className="side-item"><Mail size={15} />Cover letter</div>
                  <div className="side-item"><User size={15} />My resumes <span className="count">2</span></div>
                </aside>

                <div className="dash-main">
                  <div className="dash-head">
                    <div className="file-chip">
                      <span className="file-icon"><FileText size={17} /></span>
                      <div>
                        <b>sufyan-resume.pdf</b>
                        <span>Analyzed just now · 2 pages</span>
                      </div>
                    </div>
                    <span className="role-pill">Target role: <b>Frontend Developer</b></span>
                  </div>

                  <div className="score-grid">
                    <div className="ring-wrap">
                      <div className="score-ring">
                        <svg width="124" height="124" viewBox="0 0 124 124" aria-hidden="true">
                          <circle className="track" cx="62" cy="62" r={RING_R} />
                          <circle
                            className="value"
                            cx="62"
                            cy="62"
                            r={RING_R}
                            style={{
                              strokeDasharray: RING_C,
                              strokeDashoffset: dashSeen ? RING_C * (1 - SCORE / 100) : RING_C,
                            }}
                          />
                        </svg>
                        <div className="ring-center"><b>{score}</b><span>out of 100</span></div>
                      </div>
                      <p>Strong — 3 fixes from excellent</p>
                    </div>
                    <div>
                      {METRICS.map((m) => <Metric key={m.label} {...m} show={dashSeen} />)}
                    </div>
                  </div>

                  <div className="dash-cols">
                    <div>
                      <p className="dash-h">Missing keywords</p>
                      <div className="chips">
                        <span className="chip">TypeScript</span>
                        <span className="chip">REST APIs</span>
                        <span className="chip">CI/CD</span>
                        <span className="chip ok">React ✓</span>
                        <span className="chip ok">Next.js ✓</span>
                      </div>
                      <p className="dash-h">Strengths</p>
                      <ul className="check-list">
                        <li><Tick />Clear project experience with real products</li>
                        <li><Tick />Clean one-column layout ATS can parse</li>
                      </ul>
                    </div>
                    <div>
                      <p className="dash-h">Next steps</p>
                      <ul className="check-list">
                        <li className="done"><span className="todo" style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }} />Add TypeScript to skills section</li>
                        <li><span className="todo" />Quantify results in 2 bullet points</li>
                        <li><span className="todo" />Mention CI/CD experience from current role</li>
                        <li><span className="todo" />Shorten summary to 3 lines</li>
                      </ul>
                    </div>
                  </div>

                  <div className="roadmap">
                    <div className="roadmap-top"><b>Skill-gap roadmap</b><span>Week 2 of 4</span></div>
                    <div className="steps"><i className="on" /><i className="on" /><i /><i /></div>
                    <div className="steps-labels"><span><b>React depth</b></span><span><b>Testing</b></span><span>CI/CD basics</span><span>System design</span></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* What it checks */}
        <div className="checks">
          <div className="wrap checks-in">
            <p>Every report checks</p>
            <ul>{CHECKS.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
        </div>

        {/* How it works */}
        <section id="how">
          <div className="wrap">
            <div className="sec-head">
              <p className="kicker">How it works</p>
              <h2>Three steps. Free to start.</h2>
              <p>Most resumes are rejected by software before a person reads them. CareerGPT shows you what that software sees.</p>
            </div>
            <div className="how-grid">
              <article className="how-card">
                <span className="how-num">01</span>
                <h3>Upload your resume</h3>
                <p>Drop in the PDF or DOCX you actually send to employers. We parse it exactly the way an ATS would — including the parts it fails to read.</p>
                <div className="mini">
                  <div className="dropzone"><b>Drop your resume here</b><span>PDF or DOCX · up to 5 MB</span></div>
                </div>
              </article>
              <article className="how-card">
                <span className="how-num">02</span>
                <h3>Add the target job</h3>
                <p>Paste the job description you’re applying to. Your score is measured against that specific role, not a generic template.</p>
                <div className="mini">
                  <div className="jd-lines">
                    <i style={{ width: '92%' }} /><i className="hl" style={{ width: '78%' }} /><i style={{ width: '85%' }} /><i className="hl" style={{ width: '64%' }} /><i style={{ width: '71%' }} />
                  </div>
                  <span className="jd-tag">14 required skills detected</span>
                </div>
              </article>
              <article className="how-card">
                <span className="how-num">03</span>
                <h3>Get your score and fixes</h3>
                <p>A clear score, the keywords you’re missing, and a prioritized fix list — plus a short roadmap for the skills worth learning next.</p>
                <div className="mini">
                  <ul className="check-list">
                    <li><Tick />Score breakdown by category</li>
                    <li><Tick />Fixes ranked by impact</li>
                    <li><Tick />4-week skill roadmap</li>
                  </ul>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Product / features */}
        <section className="features" id="product">
          <div className="wrap">
            <div className="sec-head">
              <p className="kicker">Product</p>
              <h2>Everything after the score, too.</h2>
              <p>A score alone doesn’t get you hired. CareerGPT helps you close the gaps it finds — and prepare for what comes next.</p>
            </div>
            <div className="feat-grid">
              <div className="tab-list" role="tablist" aria-label="Product features">
                {FEATURES.map((f) => (
                  <button
                    key={f.id}
                    className="tab-btn"
                    role="tab"
                    id={`tab-${f.id}`}
                    aria-selected={tab === f.id}
                    aria-controls={`panel-${f.id}`}
                    onClick={() => setTab(f.id)}
                  >
                    <b>{f.title}</b>
                    <span>{f.blurb}</span>
                  </button>
                ))}
              </div>

              <div>
                {tab === 'ats' && (
                  <div className="tab-panel" role="tabpanel" id="panel-ats" aria-labelledby="tab-ats">
                    <div className="panel-head"><h3>Keyword match — Frontend Developer</h3><span>14 required · 10 found</span></div>
                    <table className="kw-table">
                      <thead><tr><th>Keyword</th><th>Status</th><th>Where it should appear</th></tr></thead>
                      <tbody>
                        {KEYWORDS.map((r) => (
                          <tr key={r.k}>
                            <td><b>{r.k}</b></td>
                            <td><span className={`status ${r.s}`}>{r.s[0].toUpperCase() + r.s.slice(1)}</span></td>
                            <td>{r.where}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {tab === 'roadmap' && (
                  <div className="tab-panel" role="tabpanel" id="panel-roadmap" aria-labelledby="tab-roadmap">
                    <div className="panel-head"><h3>Your 4-week roadmap</h3><span>~5 hrs / week</span></div>
                    <div className="timeline">
                      {ROADMAP.map((r) => (
                        <div key={r.week} className={`tl-item ${r.state}`}>
                          <span className="tl-week">{r.week}</span><span className="tl-dot" />
                          <div><b>{r.title}</b><p>{r.body}</p></div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'interview' && (
                  <div className="tab-panel" role="tabpanel" id="panel-interview" aria-labelledby="tab-interview">
                    <div className="panel-head"><h3>Likely questions — Frontend Developer</h3><span>Based on your gaps</span></div>
                    <div className="q-list">
                      {QUESTIONS.map((q) => (
                        <div key={q.q} className="q-card">
                          <div className="q-top"><span className="q-tag">{q.tag}</span><span className="q-tag level">{q.level}</span></div>
                          <p>{q.q}</p>
                          <small>{q.hint}</small>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {tab === 'chatbot' && (
                  <div className="tab-panel" role="tabpanel" id="panel-chatbot" aria-labelledby="tab-chatbot">
                    <div className="panel-head"><h3>Career chatbot</h3><span>Answers in context</span></div>
                    <div className="letter">
                      <p><b>You:</b> I have 2 years of React experience. Should I learn TypeScript or testing first for frontend roles?</p>
                      <p>
                        <b>CareerGPT:</b> Based on your resume gaps, start with <mark>TypeScript</mark> — it’s listed as required in most
                        frontend postings and your projects already use it, so it’s the fastest win. Then add <mark>testing with Vitest</mark> in week 2 of your roadmap.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Sample report */}
        <section id="sample">
          <div className="wrap">
            <div className="sec-head">
              <p className="kicker">Sample report</p>
              <h2>What you actually get.</h2>
              <p>A real example of the output — a frontend developer’s resume scored against a typical job posting. This is sample data, shown so you can judge the product before uploading anything.</p>
            </div>
            <div className="report-grid" ref={reportRef}>
              <div className="report-card">
                <span className="sample-tag">SAMPLE DATA</span>
                <h3>Score breakdown</h3>
                <p className="sub">Overall score: <b style={{ color: 'var(--ink)' }}>82 / 100</b> — strong, with three fixes worth making.</p>
                {SAMPLE_METRICS.map((m) => <Metric key={m.label} {...m} show={reportSeen} />)}
              </div>

              <div className="report-card">
                <span className="sample-tag">SAMPLE DATA</span>
                <h3>Fixes, ranked by impact</h3>
                <p className="sub">Each fix says what to change, where, and roughly what it’s worth.</p>
                <ul className="fix-list">
                  {FIXES.map((f) => (
                    <li key={f.title}>
                      <span className={`fix-pri ${f.pri}`}>{f.label}</span>
                      <div><b>{f.title}</b><p>{f.body}</p></div>
                      <span className="fix-pts">{f.pts}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>


        {/* Benefits */}
        <section id="benefits">
          <div className="wrap">
            <div className="sec-head">
              <p className="kicker">Why CareerGPT</p>
              <h2>Built to get you hired faster.</h2>
              <p>Join job seekers who have sharpened their resumes, prepared with confidence and applied smarter with AI.</p>
            </div>
            <div className="benefit-grid">
              {BENEFITS.map((b) => (
                <article key={b.title} className="benefit-card">
                  <span className="benefit-icon"><b.icon size={20} /></span>
                  <h3>{b.title}</h3>
                  <p>{b.body}</p>
                  <span className="benefit-metric">{b.metric}</span>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section className="features" id="testimonials">
          <div className="wrap">
            <div className="sec-head">
              <p className="kicker">Testimonials</p>
              <h2>What our clients say.</h2>
              <p>Don’t just take our word for it. See the results people are getting with CareerGPT.</p>
            </div>
            <div className="testi-grid">
              {TESTIMONIALS.map((t) => (
                <figure key={t.name} className="testi-card">
                  <div className="stars" aria-label="5 out of 5 stars">
                    {Array.from({ length: 5 }).map((_, i) => <Star key={i} size={15} fill="currentColor" />)}
                  </div>
                  <blockquote>“{t.quote}”</blockquote>
                  <figcaption>
                    <span className="avatar">{t.initials}</span>
                    <span><b>{t.name}</b><small>{t.role}</small></span>
                  </figcaption>
                </figure>
              ))}
            </div>
            <ul className="trust-row">
              <li>Trusted by 1000+ businesses</li>
              <li>99.9% uptime</li>
              <li>24/7 support</li>
              <li>SOC 2 compliant</li>
            </ul>
          </div>
        </section>

        {/* Pricing */}
        <section className="pricing" id="pricing">
          <div className="wrap">
            <div className="sec-head center">
              <p className="kicker">Pricing</p>
              <h2>Start free. Upgrade if it helps.</h2>
              <p>No trials that quietly convert, no countdown timers. Cancel in two clicks.</p>
            </div>
            <div className="price-grid three">
              {PLANS.map((p) => (
                <div key={p.name} className={`price-card${p.primary ? ' pro' : ''}`}>
                  <p className="price-name">
                    {p.name}
                    {p.badge && <span className="price-badge">{p.badge}</span>}
                  </p>
                  <p className="desc">{p.desc}</p>
                  <div className="price-amt"><b>{p.price}</b><span>{p.per}</span></div>
                  <ul>
                    {p.features.map((f) => (
                      <li key={f}><Check size={16} strokeWidth={2.6} />{f}</li>
                    ))}
                  </ul>
                  <Link className={`btn btn-lg ${p.primary ? 'btn-primary' : 'btn-outline'}`} to="/signup">{p.cta}</Link>
                </div>
              ))}
            </div>
            <p className="price-note">Prices in USD. Your resume data is never sold, and you can delete it at any time.</p>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq">
          <div className="wrap">
            <div className="sec-head center">
              <p className="kicker">FAQ</p>
              <h2>Questions job seekers ask.</h2>
            </div>
            <div className="faq-list">
              {FAQS.map((f, i) => {
                const open = openFaq === i;
                return (
                  <div key={f.q} className={`faq-item${open ? ' open' : ''}`}>
                    <button className="faq-q" aria-expanded={open} onClick={() => setOpenFaq(open ? null : i)}>
                      {f.q}
                      <Plus size={18} />
                    </button>
                    <div className="faq-a">{f.a}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>


        {/* Contact / booking */}
        <section id="contact">
          <div className="wrap contact-grid">
            <div>
              <p className="kicker">Contact</p>
              <h2>Ready to accelerate your career?</h2>
              <p className="contact-lede">
                Join ambitious learners and professionals using CareerGPT to improve resumes, crack interviews, and land better opportunities with AI.
              </p>
              <ul className="check-list contact-points">
                {CONTACT_POINTS.map((c) => <li key={c}><Tick />{c}</li>)}
              </ul>
              <div className="contact-info">
                <p><Mail size={18} />admin@careergpt.ai</p>
                <p><Phone size={18} />+92 306 0333943</p>
                <p><MapPin size={18} />Bahawalpur, Pakistan</p>
              </div>
            </div>

            <form className="book-card" onSubmit={submitBooking}>
              <h3>Book your career strategy session</h3>
              <div className="form-row">
                <input type="text" placeholder="Your name" value={booking.name} onChange={setField('name')} required />
                <input type="email" placeholder="Email address" value={booking.email} onChange={setField('email')} required />
              </div>
              <input type="text" placeholder="Company name" value={booking.company} onChange={setField('company')} />
              <select value={booking.businessSize} onChange={setField('businessSize')}>
                <option value="" disabled>Business size</option>
                <option value="1-10 employees">1-10 employees</option>
                <option value="11-50 employees">11-50 employees</option>
                <option value="51-200 employees">51-200 employees</option>
                <option value="200+ employees">200+ employees</option>
              </select>
              <textarea placeholder="Tell us about your career challenges and goals..." value={booking.challenges} onChange={setField('challenges')} />
              <button type="submit" className="btn btn-primary btn-lg">Book career session <ArrowRight size={16} /></button>
              <p className="form-note">By submitting this form, you agree to our <Link to="/privacy">privacy policy</Link> and <Link to="/terms">terms of service</Link>.</p>
            </form>
          </div>
        </section>

        {/* Final CTA */}
        <section style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="cta-band">
              <div>
                <h2>Find out what recruiters see first.</h2>
                <p>Run your resume against the job you want and see the score, the gaps, and the fixes — free, in about two minutes.</p>
              </div>
              <Link className="btn btn-lg" to="/signup">Analyze my resume free</Link>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <div className="foot-grid">
            <div className="foot-brand">
              <Wordmark />
              <p>Resume analysis, skill roadmaps, and interview prep for job seekers.</p>
            </div>
            <div className="foot-col">
              <h4>Product</h4>
              <Link to="/resume">Resume analyzer</Link>
              <Link to="/jobs">Job matcher</Link>
              <Link to="/roadmap">Career roadmap</Link>
              <Link to="/interview">Interview prep</Link>
              <Link to="/chatbot">Career chatbot</Link>
            </div>
            <div className="foot-col">
              <h4>Resources</h4>
              <Link to="/how-it-works">How it works</Link>
              <a href="#sample">Sample report</a>
              <a href="#faq">FAQ</a>
              <Link to="/help">Help center</Link>
              <Link to="/book-session">Book a session</Link>
            </div>
            <div className="foot-col">
              <h4>Company</h4>
              <a href="#pricing">Pricing</a>
              <Link to="/login">Sign in</Link>
              <Link to="/privacy">Privacy</Link>
              <Link to="/terms">Terms</Link>
              <Link to="/cookies">Cookies</Link>
            </div>
          </div>
          <div className="foot-bottom">
            <span>© 2026 CareerGPT. All rights reserved.</span>
            <span>Your resume data stays yours.</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
