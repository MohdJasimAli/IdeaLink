import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Field from '../../components/ui/Field.jsx';
import Input from '../../components/ui/Input.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import client from '../../api/client.js';
import { SKILLS } from '../../utils/constants.js';

export default function Settings() {
  const { user, authLoading, reloadUser } = useAuth();
  const [form, setForm] = useState(null);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [password, setPassword] = useState({ current: '', next: '', confirm: '' });
  const [passwordMsg, setPasswordMsg] = useState({ error: '', success: '' });
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name ?? '',
        username: user.username ?? '',
        college: user.college ?? '',
        department: user.department ?? '',
        year: user.year ?? '',
        phone: user.phone ?? '',
        avatarUrl: user.avatarUrl ?? '',
        bio: user.bio ?? '',
        githubUrl: user.githubUrl ?? '',
        linkedinUrl: user.linkedinUrl ?? '',
        portfolioUrl: user.portfolioUrl ?? '',
        skills: Array.isArray(user.skills) ? user.skills : [],
        customSkill: '',
        interestsText: Array.isArray(user.interests) ? user.interests.join(', ') : '',
        achievementsText: Array.isArray(user.achievements) ? user.achievements.join('\n') : '',
        openToCollaborate: user.openToCollaborate ?? true,
        hackathonReady: user.hackathonReady ?? false,
      });
    }
  }, [user]);

  if (authLoading || !form) {
    return <div className="container-page py-20"><LoadingState label="Loading settings…" /></div>;
  }

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const toggleSkill = (s) =>
    setForm((f) => ({
      ...f,
      skills: f.skills.includes(s) ? f.skills.filter((x) => x !== s) : [...f.skills, s],
    }));

  function addCustomSkill() {
    const val = form.customSkill.trim();
    if (!val || form.skills.includes(val)) return;
    setForm((f) => ({ ...f, skills: [...f.skills, val], customSkill: '' }));
  }

  async function onSave(e) {
    e.preventDefault();
    setSuccess('');
    setError('');
    setSaving(true);
    try {
      const interests = form.interestsText.split(',').map((x) => x.trim()).filter(Boolean);
      const achievements = form.achievementsText.split('\n').map((x) => x.trim()).filter(Boolean);
      await client.patch('/users/me', {
        name: form.name.trim(),
        ...(form.username.trim() ? { username: form.username.trim().toLowerCase() } : {}),
        college: form.college.trim(),
        department: form.department.trim(),
        year: form.year.trim(),
        phone: form.phone.trim() || null,
        avatarUrl: form.avatarUrl.trim(),
        bio: form.bio.trim() || null,
        githubUrl: form.githubUrl.trim(),
        linkedinUrl: form.linkedinUrl.trim(),
        portfolioUrl: form.portfolioUrl.trim(),
        skills: form.skills,
        interests,
        achievements,
        openToCollaborate: form.openToCollaborate,
        hackathonReady: form.hackathonReady,
      });
      await reloadUser();
      setSuccess('Profile & preferences saved.');
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setSaving(false);
    }
  }

  async function onPasswordChange(e) {
    e.preventDefault();
    setPasswordMsg({ error: '', success: '' });
    if (password.next !== password.confirm) {
      setPasswordMsg({ error: 'New passwords do not match.', success: '' });
      return;
    }
    setChangingPassword(true);
    try {
      const res = await client.post('/auth/password', {
        currentPassword: password.current,
        newPassword: password.next,
      });
      setPasswordMsg({ error: '', success: `${res.data.message}` });
      setPassword({ current: '', next: '', confirm: '' });
    } catch (err) {
      setPasswordMsg({ error: err.userMessage, success: '' });
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Settings"
        title="Profile, skills & account settings"
        description="Keep your portfolio, technical stack, and collaboration availability up to date."
      />

      <div className="container-page py-8">
        <div className="mb-6 flex justify-end">
          <Link to="/profile" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
            View Public Profile →
          </Link>
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card>
              <h2 className="text-lg font-bold text-slate-900">Profile Details</h2>
              <form onSubmit={onSave} noValidate className="mt-5 grid gap-4 sm:grid-cols-2">
                {success && <Alert variant="success" className="sm:col-span-2">{success}</Alert>}
                {error && <Alert variant="error" className="sm:col-span-2">{error}</Alert>}

                <Field label="Full name" htmlFor="s-name"><Input id="s-name" value={form.name} onChange={set('name')} /></Field>
                <Field label="Username" htmlFor="s-user" hint="Lowercase letters, numbers, underscores">
                  <Input id="s-user" value={form.username} onChange={set('username')} placeholder="alex_rivera" />
                </Field>
                <Field label="Organization / College (optional)" htmlFor="s-college" className="sm:col-span-2">
                  <Input id="s-college" value={form.college} onChange={set('college')} placeholder="Company, University, or Independent" />
                </Field>
                <Field label="Role / Specialty" htmlFor="s-dept"><Input id="s-dept" value={form.department} onChange={set('department')} placeholder="Full-Stack Developer, Designer…" /></Field>
                <Field label="Experience / Year" htmlFor="s-year"><Input id="s-year" value={form.year} onChange={set('year')} placeholder="e.g. 2 yrs, 3rd Year" /></Field>
                <Field label="Profile picture URL" htmlFor="s-avatar" className="sm:col-span-2">
                  <Input id="s-avatar" type="url" value={form.avatarUrl} onChange={set('avatarUrl')} placeholder="https://..." />
                </Field>

                <Field label="About / Bio" htmlFor="s-bio" className="sm:col-span-2">
                  <Textarea id="s-bio" rows={3} value={form.bio} onChange={set('bio')} placeholder="Tell teammates what you enjoy building…" />
                </Field>

                <Field label="GitHub URL" htmlFor="s-gh"><Input id="s-gh" type="url" value={form.githubUrl} onChange={set('githubUrl')} placeholder="https://github.com/you" /></Field>
                <Field label="LinkedIn URL" htmlFor="s-li"><Input id="s-li" type="url" value={form.linkedinUrl} onChange={set('linkedinUrl')} placeholder="https://linkedin.com/in/you" /></Field>
                <Field label="Portfolio / Website URL" htmlFor="s-port" className="sm:col-span-2">
                  <Input id="s-port" type="url" value={form.portfolioUrl} onChange={set('portfolioUrl')} placeholder="https://yourportfolio.dev" />
                </Field>

                <fieldset className="min-w-0 sm:col-span-2">
                  <legend className="mb-2 text-sm font-medium text-slate-700">Technical Skills</legend>
                  <div className="flex flex-wrap gap-2">
                    {Array.from(new Set([...SKILLS, ...form.skills])).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSkill(s)}
                        aria-pressed={form.skills.includes(s)}
                        className={
                          form.skills.includes(s)
                            ? 'rounded-full bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white'
                            : 'rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 ring-1 ring-inset ring-slate-300 hover:ring-blue-400'
                        }
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Input
                      value={form.customSkill}
                      onChange={set('customSkill')}
                      placeholder="Add another skill (e.g. Rust, Figma)"
                      className="max-w-xs"
                    />
                    <Button type="button" variant="secondary" size="sm" onClick={addCustomSkill}>Add</Button>
                  </div>
                </fieldset>

                <Field label="Interests (comma-separated)" htmlFor="s-int" className="sm:col-span-2">
                  <Input id="s-int" value={form.interestsText} onChange={set('interestsText')} placeholder="EdTech, Climate Tech, Open Source" />
                </Field>

                <Field label="Achievements (one per line)" htmlFor="s-ach" className="sm:col-span-2">
                  <Textarea id="s-ach" rows={3} value={form.achievementsText} onChange={set('achievementsText')} placeholder="1st Place — Campus AI Hackathon 2026&#10;Published npm package with 500+ downloads" />
                </Field>

                <div className="space-y-2.5 sm:col-span-2">
                  <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                    <input type="checkbox" checked={form.openToCollaborate} onChange={set('openToCollaborate')} className="size-4 rounded accent-blue-600" />
                    Open to collaborating on new projects
                  </label>
                  <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
                    <input type="checkbox" checked={form.hackathonReady} onChange={set('hackathonReady')} className="size-4 rounded accent-blue-600" />
                    Available for hackathons &amp; competitions
                  </label>
                </div>

                <div className="pt-2 sm:col-span-2">
                  <Button type="submit" isLoading={saving}>Save changes</Button>
                </div>
              </form>
            </Card>
          </div>

          <aside className="space-y-6">
            <Card>
              <h2 className="text-base font-bold text-slate-900">Security</h2>
              <p className="mt-1 text-xs text-slate-500">Update your account password.</p>
              <form onSubmit={onPasswordChange} noValidate className="mt-4 space-y-4">
                {passwordMsg.success && <Alert variant="success">{passwordMsg.success}</Alert>}
                {passwordMsg.error && <Alert variant="error">{passwordMsg.error}</Alert>}
                <Field label="Current password" htmlFor="pw-current" required>
                  <Input id="pw-current" type="password" value={password.current} onChange={(e) => setPassword({ ...password, current: e.target.value })} />
                </Field>
                <Field label="New password" htmlFor="pw-new" required hint="Min 8 chars, letter + number">
                  <Input id="pw-new" type="password" value={password.next} onChange={(e) => setPassword({ ...password, next: e.target.value })} />
                </Field>
                <Field label="Confirm new password" htmlFor="pw-confirm" required>
                  <Input id="pw-confirm" type="password" value={password.confirm} onChange={(e) => setPassword({ ...password, confirm: e.target.value })} />
                </Field>
                <Button type="submit" size="sm" isLoading={changingPassword}>Update password</Button>
              </form>
            </Card>
          </aside>
        </div>
      </div>
    </div>
  );
}
