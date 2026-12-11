import { useEffect, useState } from 'react';
import Modal from './ui/Modal.jsx';
import Field from './ui/Field.jsx';
import Input from './ui/Input.jsx';
import Select from './ui/Select.jsx';
import Textarea from './ui/Textarea.jsx';
import Button from './ui/Button.jsx';
import Alert from './ui/Alert.jsx';
import client from '../api/client.js';

/**
 * Reusable modal to invite a student to one of the current user's projects or ideas.
 */
export default function InviteModal({ open, onClose, targetUser, preselectedProjectId = null, preselectedIdeaId = null, onInvited }) {
  const [projects, setProjects] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [target, setTarget] = useState('');
  const [email, setEmail] = useState('');
  const [proposedRole, setProposedRole] = useState('Frontend Developer');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setSuccess('');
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
      setProjects(myProjects);
      setIdeas(myIdeas);
      if (myProjects.length) setTarget(`project:${myProjects[0].id}`);
      else if (myIdeas.length) setTarget(`idea:${myIdeas[0].id}`);
      else setTarget('');
    });
  }, [open, preselectedProjectId, preselectedIdeaId]);

  async function submit(e) {
    e.preventDefault();
    if (!target) {
      setError('Create a project or publish an idea first before inviting collaborators.');
      return;
    }
    setSending(true);
    setError('');
    setSuccess('');
    try {
      const [kind, id] = target.split(':');
      const endpoint = kind === 'project' ? `/projects/${id}/invite` : `/ideas/${id}/invite`;
      const payload = {
        ...(targetUser ? { userId: targetUser.id } : { email: email.trim() }),
        proposedRole: proposedRole.trim() || undefined,
        message: message.trim() || undefined,
      };
      const res = await client.post(endpoint, payload);
      setSuccess(res.data.message);
      setMessage('');
      setEmail('');
      onInvited?.();
      setTimeout(() => onClose?.(), 900);
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={targetUser ? `Invite ${targetUser.name} to collaborate` : 'Invite a collaborator'}
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" isLoading={sending} onClick={submit} disabled={!target || (!targetUser && !email.trim())}>
            Send invitation
          </Button>
        </>
      }
    >
      {error && <Alert variant="error" className="mb-4">{error}</Alert>}
      {success && <Alert variant="success" className="mb-4">{success}</Alert>}

      <form onSubmit={submit} className="space-y-4">
        {!preselectedProjectId && !preselectedIdeaId && (
          <Field label="Select project or idea" htmlFor="inv-target">
            <Select id="inv-target" value={target} onChange={(e) => setTarget(e.target.value)}>
              {projects.length === 0 && ideas.length === 0 && <option value="">No projects or ideas yet</option>}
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
          <Field label="Collaborator email" htmlFor="inv-email" required>
            <Input
              id="inv-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@university.edu"
            />
          </Field>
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
