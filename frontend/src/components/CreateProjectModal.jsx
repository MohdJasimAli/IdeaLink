import { useState } from 'react';
import Modal from './ui/Modal.jsx';
import Field from './ui/Field.jsx';
import Input from './ui/Input.jsx';
import Select from './ui/Select.jsx';
import Textarea from './ui/Textarea.jsx';
import Button from './ui/Button.jsx';
import Alert from './ui/Alert.jsx';
import client from '../api/client.js';
import { IDEA_CATEGORIES } from '../utils/constants.js';
import { normalizeUrl } from '../utils/url.js';

const EMPTY = {
  name: '',
  category: 'WEB_DEVELOPMENT',
  status: 'TEAM_FORMATION',
  description: '',
  problem: '',
  solution: '',
  techText: '',
  skillsText: '',
  githubUrl: '',
  demoUrl: '',
  coverImage: '',
  hackathonTag: '',
  openToCollaboration: true,
};

export default function CreateProjectModal({ open, onClose, onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const arr = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (form.name.trim().length < 4) return setError('Project title must be at least 4 characters.');
    if (form.description.trim().length < 15) return setError('Description must be at least 15 characters.');

    setSaving(true);
    try {
      const res = await client.post('/projects', {
        name: form.name.trim(),
        category: form.category,
        status: form.status,
        description: form.description.trim(),
        problem: form.problem.trim() || undefined,
        solution: form.solution.trim() || undefined,
        technologies: arr(form.techText),
        requiredSkills: arr(form.skillsText),
        githubUrl: normalizeUrl(form.githubUrl) || null,
        demoUrl: normalizeUrl(form.demoUrl) || null,
        coverImage: normalizeUrl(form.coverImage) || null,
        hackathonTag: form.hackathonTag.trim() || null,
        openToCollaboration: form.openToCollaboration,
      });
      setForm(EMPTY);
      onCreated?.(res.data.data);
      onClose?.();
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Publish a project"
      size="lg"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" isLoading={saving} onClick={submit}>Publish project</Button>
        </>
      }
    >
      {error && <Alert variant="error" className="mb-4">{error}</Alert>}
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Project title" htmlFor="cp-name" required className="sm:col-span-2">
          <Input id="cp-name" value={form.name} onChange={set('name')} placeholder="e.g. StudySync — Collaborative Exam Prep" />
        </Field>

        <Field label="Category" htmlFor="cp-cat" required>
          <Select id="cp-cat" value={form.category} onChange={set('category')}>
            {IDEA_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
        </Field>

        <Field label="Current status" htmlFor="cp-status" required>
          <Select id="cp-status" value={form.status} onChange={set('status')}>
            <option value="TEAM_FORMATION">Planning / Team Formation</option>
            <option value="DEVELOPMENT">In Development</option>
            <option value="TESTING">Testing</option>
            <option value="PROTOTYPE_READY">Prototype Ready</option>
            <option value="COMPLETED">Completed</option>
          </Select>
        </Field>

        <Field label="Overview / description" htmlFor="cp-desc" required className="sm:col-span-2">
          <Textarea id="cp-desc" rows={3} value={form.description} onChange={set('description')} placeholder="What does your project do and who is it for?" />
        </Field>

        <Field label="Problem statement (optional)" htmlFor="cp-prob">
          <Textarea id="cp-prob" rows={2} value={form.problem} onChange={set('problem')} placeholder="What problem does it solve?" />
        </Field>

        <Field label="Solution & architecture (optional)" htmlFor="cp-sol">
          <Textarea id="cp-sol" rows={2} value={form.solution} onChange={set('solution')} placeholder="How are you building it?" />
        </Field>

        <Field label="Tech stack (comma-separated)" htmlFor="cp-tech" hint="React, FastAPI, PostgreSQL">
          <Input id="cp-tech" value={form.techText} onChange={set('techText')} placeholder="React, Node.js, MongoDB" />
        </Field>

        <Field label="Skills needed (comma-separated)" htmlFor="cp-skills" hint="UI/UX, Backend, ML">
          <Input id="cp-skills" value={form.skillsText} onChange={set('skillsText')} placeholder="UI/UX, Backend, DevOps" />
        </Field>

        <Field label="GitHub repo URL" htmlFor="cp-gh">
          <Input id="cp-gh" type="text" inputMode="url" value={form.githubUrl} onChange={set('githubUrl')} placeholder="https://github.com/..." />
        </Field>

        <Field label="Live demo URL" htmlFor="cp-demo">
          <Input id="cp-demo" type="text" inputMode="url" value={form.demoUrl} onChange={set('demoUrl')} placeholder="https://..." />
        </Field>

        <Field label="Cover image URL (optional)" htmlFor="cp-cover">
          <Input id="cp-cover" type="text" inputMode="url" value={form.coverImage} onChange={set('coverImage')} placeholder="https://..." />
        </Field>

        <Field label="Hackathon / event tag (optional)" htmlFor="cp-hack">
          <Input id="cp-hack" value={form.hackathonTag} onChange={set('hackathonTag')} placeholder="e.g. Smart India Hackathon" />
        </Field>

        <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700 sm:col-span-2">
          <input
            type="checkbox"
            checked={form.openToCollaboration}
            onChange={set('openToCollaboration')}
            className="size-4 rounded accent-blue-600"
          />
          Open to collaborators — allow others to request to join this team
        </label>
      </form>
    </Modal>
  );
}
