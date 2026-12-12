import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import Modal from './ui/Modal.jsx';
import Field from './ui/Field.jsx';
import Input from './ui/Input.jsx';
import Select from './ui/Select.jsx';
import Textarea from './ui/Textarea.jsx';
import Button from './ui/Button.jsx';
import Alert from './ui/Alert.jsx';
import Avatar from './ui/Avatar.jsx';
import client from '../api/client.js';
import useDebouncedValue from '../hooks/useDebouncedValue.js';

/**
 * Reusable modal to invite a collaborator to a project or idea led/owned by the current user.
 * Supports preselected targetUser OR searching collaborators by name / @username / email.
 */
export default function InviteModal({ open, onClose, targetUser, preselectedProjectId = null, preselectedIdeaId = null, onInvited }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [target, setTarget] = useState('');
  const [lookup, setLookup] = useState('');
  const [pickedUser, setPickedUser] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);
  const [proposedRole, setProposedRole] = useState('Frontend Developer');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const debouncedLookup = useDebouncedValue(lookup, 250);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSuccess('');
    setLookup('');
    setPickedUser(null);
    setSuggestions([]);

    if (preselectedProjectId) {
      setTarget(`project:${preselectedProjectId}`);
      return;
    }
    if (preselectedIdeaId) {
      setTarget(`idea:${preselectedIdeaId}`);
      return;
    }

    Promise.all([
      client.get('/projects/mine').then((r) => r.data.data ?? []).catch(() => []),
      client.get('/ideas/mine').then((r) => r.data.data ?? []).catch(() => []),
    ]).then(([myProjects, myIdeas]) => {
      const ledProjects = myProjects.filter(
        (p) =>
          p.leadId === user?.id ||
          (p.members ?? []).some((m) => m.userId === user?.id && m.role === 'LEAD') ||
          user?.role === 'ADMIN'
      );
      setProjects(ledProjects);
      setIdeas(myIdeas);
      if (ledProjects.length) setTarget(`project:${ledProjects[0].id}`);
      else if (myIdeas.length) setTarget(`idea:${myIdeas[0].id}`);
      else setTarget('');
    });
  }, [open, preselectedProjectId, preselectedIdeaId, user?.id, user?.role]);

  useEffect(() => {
    if (!open || targetUser || pickedUser) return;
    const q = debouncedLookup.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    client
      .get('/users/collaborators', { params: { search: q, limit: 6 } })
      .then((res) => {
        if (cancelled) return;
        const list = (res.data.data?.items ?? []).filter((u) => u.id !== user?.id);
        setSuggestions(list);
      })
      .catch(() => {
        if (!cancelled) setSuggestions([]);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, targetUser, pickedUser, debouncedLookup, user?.id]);

  async function submit(e) {
    e.preventDefault();
    if (!target) {
      setError('Create a project or publish an idea first before inviting collaborators.');
      return;
    }

    const activeUser = targetUser || pickedUser;
    const rawLookup = lookup.trim();
    if (!activeUser && !rawLookup) {
      setError('Select a user from search or enter their email / @username.');
      return;
    }

    setSending(true);
    setError('');
    setSuccess('');
    try {
      const [kind, id] = target.split(':');
      const endpoint = kind === 'project' ? `/projects/${id}/invite` : `/ideas/${id}/invite`;

      let identityPayload;
      if (activeUser) {
        identityPayload = { userId: activeUser.id };
      } else if (rawLookup.includes('@') && rawLookup.includes('.') && !rawLookup.startsWith('@')) {
        identityPayload = { email: rawLookup };
      } else {
        identityPayload = { username: rawLookup.replace(/^@/, '') };
      }

      const res = await client.post(endpoint, {
        ...identityPayload,
        proposedRole: proposedRole.trim() || undefined,
        message: message.trim() || undefined,
      });
      setSuccess(res.data.message);
      setMessage('');
      setLookup('');
      setPickedUser(null);
      onInvited?.();
      setTimeout(() => onClose?.(), 900);
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setSending(false);
    }
  }

  const effectiveTarget = targetUser || pickedUser;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={targetUser ? `Invite ${targetUser.name} to collaborate` : 'Invite a collaborator'}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            isLoading={sending}
            onClick={submit}
            disabled={!target || (!effectiveTarget && !lookup.trim())}
          >
            Send invitation
          </Button>
        </>
      }
    >
      {error && <Alert variant="error" className="mb-4">{error}</Alert>}
      {success && <Alert variant="success" className="mb-4">{success}</Alert>}

      <form onSubmit={submit} className="space-y-4">
        {!preselectedProjectId && !preselectedIdeaId && (
          <Field label="Select project or idea you lead" htmlFor="inv-target">
            <Select id="inv-target" value={target} onChange={(e) => setTarget(e.target.value)}>
              {projects.length === 0 && ideas.length === 0 && <option value="">No projects or ideas led by you</option>}
              {projects.map((p) => (
                <option key={p.id} value={`project:${p.id}`}>Project: {p.name}</option>
              ))}
              {ideas.map((i) => (
                <option key={i.id} value={`idea:${i.id}`}>Idea: {i.title}</option>
              ))}
            </Select>
          </Field>
        )}

        {!targetUser && (
          <div>
            <Field label="Find user by name, @username, or email" htmlFor="inv-lookup" required>
              {pickedUser ? (
                <div className="flex items-center justify-between rounded-xl bg-blue-50 px-3 py-2 ring-1 ring-blue-200">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={pickedUser.name} src={pickedUser.avatarUrl} size="sm" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{pickedUser.name}</p>
                      {pickedUser.username && <p className="text-xs text-slate-500">@{pickedUser.username}</p>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setPickedUser(null); setLookup(''); }}
                    className="text-xs font-semibold text-blue-600 hover:underline"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <Input
                  id="inv-lookup"
                  value={lookup}
                  onChange={(e) => setLookup(e.target.value)}
                  placeholder="Type a name, @username, or email…"
                />
              )}
            </Field>

            {!pickedUser && (searching || suggestions.length > 0) && (
              <div className="mt-2 max-h-44 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                {searching ? (
                  <p className="px-3 py-2 text-xs text-slate-500">Searching users…</p>
                ) : (
                  suggestions.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => { setPickedUser(u); setSuggestions([]); }}
                      className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:bg-slate-50"
                    >
                      <Avatar name={u.name} src={u.avatarUrl} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{u.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {u.username ? `@${u.username}` : ''}{u.skills?.length ? ` · ${u.skills.slice(0, 3).join(', ')}` : ''}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        <Field label="Team role / responsibility" htmlFor="inv-role" hint="e.g. Frontend Lead, ML Engineer, UI/UX Designer">
          <Input
            id="inv-role"
            value={proposedRole}
            onChange={(e) => setProposedRole(e.target.value)}
            placeholder="Frontend Developer"
          />
        </Field>

        <Field label="Personal message (optional)" htmlFor="inv-msg">
          <Textarea
            id="inv-msg"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Hey! We're building this project and think your skills would be a great fit…"
          />
        </Field>
      </form>
    </Modal>
  );
}
