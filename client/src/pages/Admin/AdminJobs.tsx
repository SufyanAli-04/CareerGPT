import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import adminService, {
  CURRENCIES, EXPERIENCE_LEVELS, JOB_CATEGORIES, JOB_TYPES, type JobInput, type JobListing,
} from '../../services/adminService';
import {
  AdminHead, AIcon, ConfirmDialog, type ConfirmState, EmptyState, formatDay, initials, Modal, ModalHead, Pager, Pill, TableSkeleton,
} from '../../components/Light/AdminUI';
import { StillLoading } from '../../components/Light/PageState';
import { errorToast, successToast } from '../../utils/toast';

const PAGE_SIZE = 8;
const STATUS_TONE = { live: 'green', draft: 'amber', expired: 'grey' } as const;
const STATUS_LABEL = { live: 'Live', draft: 'Draft', expired: 'Expired' } as const;

const emptyForm = (): JobInput => ({
  title: '', company: '', location: '', category: 'Engineering', skills: '', description: '', jobType: 'Full-time',
  experienceLevel: 'Entry level', salaryMin: '', salaryMax: '', currency: 'USD', applyUrl: '', deadline: '', status: 'live',
});

const toForm = (j: JobListing): JobInput => ({
  title: j.title, company: j.company, location: j.location, category: j.category, skills: (j.skills || []).join(', '),
  description: j.description, jobType: j.jobType || 'Full-time', experienceLevel: j.experienceLevel || 'Entry level',
  salaryMin: j.salaryMin ? String(j.salaryMin) : '', salaryMax: j.salaryMax ? String(j.salaryMax) : '',
  currency: j.currency || 'USD', applyUrl: j.applyUrl || '', deadline: j.deadline ? j.deadline.slice(0, 10) : '',
  status: j.status === 'draft' ? 'draft' : 'live',
});

const AdminJobs: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [totals, setTotals] = useState<{ all: number; live: number } | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<JobListing | null>(null);
  const [form, setForm] = useState<JobInput>(emptyForm());
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [busy, setBusy] = useState(false);
  const firstLoad = useRef(true);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    adminService
      .getJobListings({ search: debounced, category, status, page, limit: PAGE_SIZE })
      .then((res) => {
        if (!alive) return;
        setJobs(res.data.jobs);
        setTotals(res.data.totals);
        setTotal(res.data.pagination.total);
        setPages(res.data.pagination.pages);
        if (page > res.data.pagination.pages) setPage(res.data.pagination.pages);
      })
      .catch(() => { if (alive) setError(true); })
      .finally(() => { if (alive) { setLoading(false); firstLoad.current = false; } });
    return () => { alive = false; };
  }, [debounced, category, status, page, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const filtersOn = !!(debounced || category || status);
  const resetFilters = () => { setSearch(''); setDebounced(''); setCategory(''); setStatus(''); setPage(1); };

  const openForm = (job: JobListing | null) => {
    setEditing(job);
    setForm(job ? toForm(job) : emptyForm());
    setFormError('');
    setFormOpen(true);
  };
  // Arriving from the dashboard's "Add job" button opens the form straight away.
  useEffect(() => {
    if ((location.state as { openAdd?: boolean } | null)?.openAdd) {
      openForm(null);
      navigate(location.pathname, { replace: true, state: null });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);
  const closeForm = useCallback(() => { if (!saving) setFormOpen(false); }, [saving]);
  const set = (k: keyof JobInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim() || !form.company.trim() || !form.location.trim()) return setFormError('Title, company and location are required.');
    if (!form.skills.trim()) return setFormError('Add at least one skill so Job Matcher can match this job.');
    if (!form.description.trim()) return setFormError('Add a short description.');
    if (form.salaryMin && form.salaryMax && Number(form.salaryMin) > Number(form.salaryMax)) return setFormError('Salary minimum cannot be above the maximum.');
    setSaving(true);
    try {
      if (editing) await adminService.editJobListing(editing._id, form);
      else await adminService.addJobListing(form);
      successToast(editing ? `“${form.title}” updated.` : form.status === 'live' ? `“${form.title}” published — now visible in Job Matcher.` : `“${form.title}” saved as draft.`);
      setFormOpen(false);
      if (!editing) setPage(1);
      reload();
    } catch (err: any) {
      setFormError(err?.response?.data?.message || 'Could not save the job. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = (j: JobListing) => setConfirm({
    title: 'Delete this job?',
    text: `“${j.title}” at ${j.company} will be removed from Job Matcher. This cannot be undone.`,
    yes: 'Delete job', danger: true, icon: 'trash',
    onYes: async () => {
      setBusy(true);
      try {
        await adminService.deleteJobListing(j._id);
        successToast('Job deleted.');
        setConfirm(null);
        reload();
      } catch (err: any) {
        errorToast(err?.response?.data?.message || 'Could not delete the job.');
      } finally {
        setBusy(false);
      }
    },
  });

  const showSkeleton = loading && firstLoad.current;

  return (
    <div>
      <AdminHead title="Jobs" text="Job listings shown to users in Job Matcher. Drafts stay hidden until you publish them.">
        {totals && <span className="adm-count-note"><b>{totals.all}</b> total jobs · <b>{totals.live}</b> live</span>}
        <button type="button" className="btn" onClick={() => openForm(null)}><AIcon name="plus" />Add job</button>
      </AdminHead>

      <div className="adm-filters">
        <div className="adm-search">
          <AIcon name="search" />
          <input className="adm-input" type="search" placeholder="Search title or company…" aria-label="Search jobs" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <select className="adm-input" aria-label="Filter by category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
          <option value="">All categories</option>
          {JOB_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="adm-input" aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">All statuses</option><option value="live">Live</option><option value="draft">Draft</option><option value="expired">Expired</option>
        </select>
      </div>

      <div className="card adm-table-card" aria-busy={loading}>
        {showSkeleton ? (
          <><TableSkeleton /><div style={{ padding: '0 16px 14px' }}><StillLoading /></div></>
        ) : error ? (
          <EmptyState icon="alert" title="Couldn't load jobs" text="The server didn't answer. Nothing was changed, so try again."
            action={<button type="button" className="btn" onClick={reload}>Retry</button>} />
        ) : jobs.length === 0 ? (
          filtersOn ? (
            <EmptyState icon="briefcase" title="No jobs match your search" text="Try a different title or company, or clear the filters to see every listing."
              action={<button type="button" className="btn ghost" onClick={resetFilters}>Clear search and filters</button>} />
          ) : (
            <EmptyState icon="briefcase" title="No job listings yet" text="Add your first listing. Live jobs appear in Job Matcher for users straight away; drafts stay hidden."
              action={<button type="button" className="btn" onClick={() => openForm(null)}><AIcon name="plus" />Add job</button>} />
          )
        ) : (
          <>
            <table className="adm-tbl" aria-label="Jobs" style={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
              <thead>
                <tr>
                  <th>Job</th><th>Location</th><th className="adm-col-md">Category</th><th>Salary</th><th className="adm-col-xl">Type</th>
                  <th>Status</th><th className="adm-col-lg">Posted</th><th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => {
                  const st = j.displayStatus ?? 'live';
                  return (
                    <tr key={j._id}>
                      <td className="cell-main">
                        <div className="adm-cell-user">
                          <span className="adm-avatar">{initials(j.company)}</span>
                          <span><b>{j.title}</b><small>{j.company}</small></span>
                        </div>
                      </td>
                      <td data-label="Location" className="adm-muted">{j.location}</td>
                      <td data-label="Category" className="adm-col-md"><Pill tone="grey">{j.category}</Pill></td>
                      <td data-label="Salary" className="adm-nowrap">{j.salaryLabel || '—'}</td>
                      <td data-label="Type" className="adm-nowrap adm-muted adm-col-xl">{j.jobType || '—'}</td>
                      <td data-label="Status"><Pill tone={STATUS_TONE[st]} dot>{STATUS_LABEL[st]}</Pill></td>
                      <td data-label="Posted" className="adm-nowrap adm-muted adm-col-lg">{formatDay(j.createdAt)}</td>
                      <td data-label="Actions">
                        <div className="adm-row-actions">
                          <button type="button" className="adm-act" onClick={() => openForm(j)} title={`Edit ${j.title}`}><AIcon name="pencil" size={15} />Edit</button>
                          <button type="button" className="adm-act danger" onClick={() => remove(j)} title={`Delete ${j.title}`}><AIcon name="trash" size={15} />Delete</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pager page={page} pages={pages} pageSize={PAGE_SIZE} total={total} noun="jobs" onPage={setPage} />
          </>
        )}
      </div>

      <Modal open={formOpen} onClose={closeForm} labelledBy="adm-job-title" wide>
        <ModalHead id="adm-job-title" title={editing ? 'Edit job' : 'Add job'} text="Listings appear in Job Matcher once published. Drafts stay hidden from users." onClose={closeForm} />
        <form onSubmit={submit} noValidate>
          <div className="adm-modal-body">
            <div className="adm-form-grid">
              <div className="adm-field"><label htmlFor="jf-title">Job title</label><input className="adm-input" id="jf-title" value={form.title} onChange={set('title')} placeholder="e.g. Frontend Developer (React)" autoFocus /></div>
              <div className="adm-field"><label htmlFor="jf-company">Company</label><input className="adm-input" id="jf-company" value={form.company} onChange={set('company')} placeholder="e.g. TechNova Labs" /></div>
              <div className="adm-field"><label htmlFor="jf-location">Location</label><input className="adm-input" id="jf-location" value={form.location} onChange={set('location')} placeholder="e.g. Remote, or Lahore, Pakistan" /></div>
              <div className="adm-field"><label htmlFor="jf-category">Category</label>
                <select className="adm-input" id="jf-category" value={form.category} onChange={set('category')}>{JOB_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="adm-field"><label htmlFor="jf-type">Job type</label>
                <select className="adm-input" id="jf-type" value={form.jobType} onChange={set('jobType')}>{JOB_TYPES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="adm-field"><label htmlFor="jf-exp">Experience level</label>
                <select className="adm-input" id="jf-exp" value={form.experienceLevel} onChange={set('experienceLevel')}>{EXPERIENCE_LEVELS.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="adm-field"><label htmlFor="jf-salmin">Salary minimum</label><input className="adm-input" id="jf-salmin" type="number" min="0" step="1000" value={form.salaryMin} onChange={set('salaryMin')} placeholder="e.g. 90000" /></div>
              <div className="adm-field"><label htmlFor="jf-salmax">Salary maximum</label><input className="adm-input" id="jf-salmax" type="number" min="0" step="1000" value={form.salaryMax} onChange={set('salaryMax')} placeholder="e.g. 120000" /></div>
              <div className="adm-field"><label htmlFor="jf-currency">Currency</label>
                <select className="adm-input" id="jf-currency" value={form.currency} onChange={set('currency')}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></div>
              <div className="adm-field"><label htmlFor="jf-status">Status</label>
                <select className="adm-input" id="jf-status" value={form.status} onChange={set('status')}><option value="live">Live</option><option value="draft">Draft</option></select>
                <span className="hint">Choose Draft to save without showing it to users.</span></div>
              <div className="adm-field full"><label htmlFor="jf-skills">Skills</label><input className="adm-input" id="jf-skills" value={form.skills} onChange={set('skills')} placeholder="e.g. React, TypeScript, REST APIs" />
                <span className="hint">Comma separated. Job Matcher uses these to match candidates.</span></div>
              <div className="adm-field"><label htmlFor="jf-url">Apply URL</label><input className="adm-input" id="jf-url" type="url" value={form.applyUrl} onChange={set('applyUrl')} placeholder="https://company.com/careers/role" /></div>
              <div className="adm-field"><label htmlFor="jf-deadline">Application deadline</label><input className="adm-input" id="jf-deadline" type="date" value={form.deadline} onChange={set('deadline')} /></div>
              <div className="adm-field full"><label htmlFor="jf-desc">Description</label>
                <textarea className="adm-input" id="jf-desc" value={form.description} onChange={set('description')} placeholder="What the role involves, what you are looking for, and how to apply…" /></div>
            </div>
            {formError && <p className="adm-form-err" role="alert">{formError}</p>}
          </div>
          <div className="adm-modal-foot">
            <button type="button" className="btn ghost" onClick={closeForm} disabled={saving}>Cancel</button>
            <button type="submit" className="btn" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : form.status === 'live' ? 'Publish job' : 'Save draft'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog state={confirm} busy={busy} onClose={() => setConfirm(null)} onConfirm={() => confirm && confirm.onYes()} />
    </div>
  );
};

export default AdminJobs;
