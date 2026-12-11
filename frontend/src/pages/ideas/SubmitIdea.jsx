import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Field from '../../components/ui/Field.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import client from '../../api/client.js';
import { IDEA_CATEGORIES, IDEA_STAGES, SUPPORT_OPTIONS } from '../../utils/constants.js';
import focusFirstError from '../../utils/focusFirstError.js';

const EMPTY = {
  title: '',
  category: '',
  problemStatement: '',
  proposedSolution: '',
  expectedImpact: '',
  techText: '',
  skillsText: '',
  tagsText: '',
  imagesText: '',
  supportNeeded: ['Team Members'],
  currentStage: 'JUST_AN_IDEA',
  hasExistingTeam: false,
  existingTeamMembers: '',
  openToCollaboration: true,
  demoLink: '',
};

const SERVER_KEY_MAP = { techStack: 'techText', requiredSkills: 'skillsText', tags: 'tagsText', images: 'imagesText' };

function toPayload(f) {
  const arr = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
  return {
    title: f.title.trim(),
    category: f.category,
    problemStatement: f.problemStatement.trim(),
    proposedSolution: f.proposedSolution.trim(),
    expectedImpact: f.expectedImpact.trim(),
    techStack: arr(f.techText),
    requiredSkills: arr(f.skillsText),
    tags: arr(f.tagsText),
    images: arr(f.imagesText),
    supportNeeded: f.supportNeeded,
    currentStage: f.currentStage,
    hasExistingTeam: f.hasExistingTeam,
    existingTeamMembers: f.existingTeamMembers.trim(),
    openToCollaboration: f.openToCollaboration,
    demoLink: f.demoLink.trim(),
  };
}

export default function SubmitIdea() {
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(isEdit);

  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    client
      .get(`/ideas/${id}`)
      .then((res) => {
        if (cancelled) return;
        const d = res.data.data;
        setForm({
          title: d.title,
          category: d.category,
          problemStatement: d.problemStatement,
          proposedSolution: d.proposedSolution,
          expectedImpact: d.expectedImpact,
          techText: (d.techStack ?? []).join(', '),
          skillsText: (d.requiredSkills ?? []).join(', '),
          tagsText: (d.tags ?? []).join(', '),
          imagesText: (d.images ?? []).join(', '),
          supportNeeded: d.supportNeeded?.length ? d.supportNeeded : ['Team Members'],
          currentStage: d.currentStage,
          hasExistingTeam: d.hasExistingTeam,
          existingTeamMembers: d.existingTeamMembers ?? '',
          openToCollaboration: d.openToCollaboration ?? true,
          demoLink: d.demoLink ?? '',
        });
      })
      .catch((err) => { if (!cancelled) setServerError(err.userMessage); })
      .finally(() => { if (!cancelled) setLoadingEdit(false); });
    return () => { cancelled = true; };
  }, [id, isEdit]);

  const set = (key) => (e) =>
    setForm({ ...form, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const toggleSupport = (opt) =>
    setForm((f) => ({
      ...f,
      supportNeeded: f.supportNeeded.includes(opt)
        ? f.supportNeeded.filter((x) => x !== opt)
        : [...f.supportNeeded, opt],
    }));

  function validate() {
    const errs = {};
    if (form.title.trim().length < 5) errs.title = 'At least 5 characters';
    if (!form.category) errs.category = 'Pick a category';
    if (form.problemStatement.trim().length < 20) errs.problemStatement = 'At least 20 characters — describe the real problem';
    if (form.proposedSolution.trim().length < 20) errs.proposedSolution = 'At least 20 characters — how will you solve it?';
    if (form.expectedImpact.trim().length < 10) errs.expectedImpact = 'At least 10 characters';
    if (form.supportNeeded.length === 0) errs.supportNeeded = 'Select at least one type of support';
    if (form.demoLink.trim() && !/^https?:\/\//.test(form.demoLink.trim())) errs.demoLink = 'Must start with http(s)://';
    setErrors(errs);
    focusFirstError(errs, {
      title: 'i-title',
      category: 'i-cat',
      problemStatement: 'i-problem',
      proposedSolution: 'i-solution',
      expectedImpact: 'i-impact',
      supportNeeded: 'support-group',
      demoLink: 'i-link',
    });
    return Object.keys(errs).length === 0;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setServerError('');
    setSuccess('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = toPayload(form);
      if (isEdit) {
        await client.patch(`/ideas/${id}`, payload);
        setSuccess('Idea updated!');
        setTimeout(() => navigate(`/ideas/${id}`), 800);
      } else {
        const res = await client.post('/ideas', payload);
        const createdId = res.data.data?.id;
        setSuccess('Idea published! Redirecting…');
        setTimeout(() => navigate(createdId ? `/ideas/${createdId}` : '/ideas/my'), 900);
      }
    } catch (err) {
      const fieldErrors = err.response?.data?.errors;
      if (fieldErrors) {
        const mapped = {};
        for (const [k, v] of Object.entries(fieldErrors)) mapped[SERVER_KEY_MAP[k] ?? k] = v[0];
        setErrors(mapped);
        setServerError('Please fix the highlighted fields.');
      } else {
        setServerError(err.userMessage);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (loadingEdit) return <div className="container-page py-20"><LoadingState label="Loading idea…" /></div>;

  return (
    <div className="container-page max-w-4xl py-10">
      <PageHeader
        eyebrow={isEdit ? 'Edit Idea' : 'Publish an Idea'}
        title={isEdit ? 'Update your idea' : 'Share an idea & find co-builders'}
        description="Describe the problem, your proposed solution, and the collaborators you need. Published ideas appear in the Ideas Hub immediately."
      />

      <div className="mt-8 grid gap-6">
        <Card>
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Creator</h2>
              <p className="text-xs text-slate-500">
                {user?.name} · {[user?.college, user?.department, user?.year].filter(Boolean).join(' · ')}
              </p>
            </div>
            <Link to="/settings" className="text-xs font-semibold text-blue-600 hover:underline">Edit profile</Link>
          </div>
        </Card>

        <Card>
          <form onSubmit={onSubmit} noValidate className="grid gap-5">
            {serverError && <Alert variant="error">{serverError}</Alert>}
            {success && <Alert variant="success">{success}</Alert>}

            <Field label="Idea title" htmlFor="i-title" required error={errors.title}>
              <Input id="i-title" value={form.title} invalid={!!errors.title} onChange={set('title')} placeholder="e.g. Peer-to-peer campus textbook & lab kit exchange" />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Category" htmlFor="i-cat" required error={errors.category}>
                <Select id="i-cat" value={form.category} invalid={!!errors.category} onChange={set('category')}>
                  <option value="" disabled>Choose…</option>
                  {IDEA_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </Select>
              </Field>
              <Field label="Development stage" htmlFor="i-stage" required>
                <Select id="i-stage" value={form.currentStage} onChange={set('currentStage')}>
                  {IDEA_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </Select>
              </Field>
            </div>

            <Field label="Problem statement" htmlFor="i-problem" required error={errors.problemStatement}>
              <Textarea id="i-problem" rows={4} value={form.problemStatement} invalid={!!errors.problemStatement} onChange={set('problemStatement')} placeholder="What real-world problem does this solve?" />
            </Field>

            <Field label="Proposed solution" htmlFor="i-solution" required error={errors.proposedSolution}>
              <Textarea id="i-solution" rows={4} value={form.proposedSolution} invalid={!!errors.proposedSolution} onChange={set('proposedSolution')} placeholder="How does your solution work?" />
            </Field>

            <Field label="Expected impact" htmlFor="i-impact" required error={errors.expectedImpact}>
              <Textarea id="i-impact" rows={3} value={form.expectedImpact} invalid={!!errors.expectedImpact} onChange={set('expectedImpact')} placeholder="Who benefits and what changes?" />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Technologies (comma-separated)" htmlFor="i-tech" error={errors.techText}>
                <Input id="i-tech" value={form.techText} invalid={!!errors.techText} onChange={set('techText')} placeholder="React, Node.js, PostgreSQL" />
              </Field>
              <Field label="Skills / collaborators needed (comma-separated)" htmlFor="i-skills" error={errors.skillsText}>
                <Input id="i-skills" value={form.skillsText} invalid={!!errors.skillsText} onChange={set('skillsText')} placeholder="UI/UX, Backend, AI/ML" />
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Tags (comma-separated)" htmlFor="i-tags" error={errors.tagsText}>
                <Input id="i-tags" value={form.tagsText} invalid={!!errors.tagsText} onChange={set('tagsText')} placeholder="edtech, sustainability, hackathon" />
              </Field>
              <Field label="Supporting image URLs (comma-separated)" htmlFor="i-images" error={errors.imagesText}>
                <Input id="i-images" value={form.imagesText} invalid={!!errors.imagesText} onChange={set('imagesText')} placeholder="https://..." />
              </Field>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Existing team?" htmlFor="i-team">
                <Select id="i-team" value={form.hasExistingTeam ? 'yes' : 'no'} onChange={(e) => setForm({ ...form, hasExistingTeam: e.target.value === 'yes' })}>
                  <option value="no">No — looking for teammates</option>
                  <option value="yes">Yes — core team already started</option>
                </Select>
              </Field>
              <Field label="Demo / pitch deck / repo URL (optional)" htmlFor="i-link" error={errors.demoLink}>
                <Input id="i-link" type="url" inputMode="url" value={form.demoLink} invalid={!!errors.demoLink} onChange={set('demoLink')} placeholder="https://…" />
              </Field>
            </div>

            {form.hasExistingTeam && (
              <Field label="Current team members" htmlFor="i-members">
                <Textarea id="i-members" rows={2} value={form.existingTeamMembers} onChange={set('existingTeamMembers')} placeholder="Alex (Backend), Maya (UI/UX)" />
              </Field>
            )}

            <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={form.openToCollaboration}
                onChange={set('openToCollaboration')}
                className="size-4 rounded accent-blue-600"
              />
              Open to collaboration requests from other users
            </label>

            <fieldset id="support-group" tabIndex={-1} className="min-w-0 border-0 p-0 focus:outline-none">
              <legend className="mb-2 text-sm font-medium text-slate-700">
                Support or collaborators needed <span className="text-rose-500">*</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {SUPPORT_OPTIONS.map((opt) => {
                  const active = form.supportNeeded.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => toggleSupport(opt)}
                      aria-pressed={active}
                      className={
                        active
                          ? 'rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white'
                          : 'rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-300 hover:ring-blue-400'
                      }
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {errors.supportNeeded && <p className="mt-1.5 text-xs font-medium text-rose-600" role="alert">{errors.supportNeeded}</p>}
            </fieldset>

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-5">
              <Button type="submit" isLoading={submitting}>
                {isEdit ? 'Save changes' : 'Publish idea'}
              </Button>
              <Button variant="ghost" onClick={() => navigate(isEdit ? `/ideas/${id}` : '/dashboard')}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
