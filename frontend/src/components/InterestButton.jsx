import { useEffect, useId, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Button from './ui/Button.jsx';
import Modal from './ui/Modal.jsx';
import Field from './ui/Field.jsx';
import Input from './ui/Input.jsx';
import Textarea from './ui/Textarea.jsx';
import Alert from './ui/Alert.jsx';
import client from '../api/client.js';

function interestIsActive(interest) {
  if (!interest) return false;
  if (typeof interest === 'object') return ['PENDING', 'APPROVED'].includes(interest.status);
  return true;
}

export default function InterestButton({ idea, onSent, size = 'md', type = 'idea', label }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const messageId = useId();
  const roleId = useId();
  const [open, setOpen] = useState(false);
  const [proposedRole, setProposedRole] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(() => interestIsActive(idea.myInterest));

  useEffect(() => {
    setSent(interestIsActive(idea.myInterest));
  }, [idea.myInterest]);

  if (idea.viewerIsOwner || idea.viewerIsLead || idea.viewerIsMember) return null;
  if (idea.openToCollaboration === false) return null;

  function handleClick() {
    if (sent) return;
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    setError('');
    setOpen(true);
  }

  async function submit() {
    setSending(true);
    setError('');
    try {
      const endpoint = type === 'project' ? `/projects/${idea.id}/interest` : `/ideas/${idea.id}/interest`;
      await client.post(endpoint, {
        message: message.trim() || undefined,
        ...(type === 'project' && proposedRole.trim() ? { proposedRole: proposedRole.trim() } : {}),
      });
      setSent(true);
      setOpen(false);
      onSent?.();
    } catch (err) {
      if (err.response?.status === 409) {
        setSent(true);
        setOpen(false);
        onSent?.();
      } else {
        setError(err.userMessage);
      }
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
        role="status"
        aria-live="polite"
      >
        <span aria-hidden="true">✓</span> Requested
      </span>
    );
  }

  return (
    <>
      <Button variant={size === 'sm' ? 'secondary' : 'primary'} size={size} onClick={handleClick}>
        {label || (type === 'project' ? 'Request to join' : 'Collaborate')}
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Collaborate on ${idea.title || idea.name}`}
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" isLoading={sending} onClick={submit}>Send request</Button>
          </>
        }
      >
        {error && <Alert variant="error" className="mb-4">{error}</Alert>}
        <p className="text-sm text-slate-600">
          Introduce yourself to the {type === 'project' ? 'project lead' : 'idea creator'} and let them know how you can contribute.
        </p>
        {type === 'project' && (
          <Field label="Role you want to take (optional)" htmlFor={roleId} className="mt-4">
            <Input
              id={roleId}
              value={proposedRole}
              onChange={(e) => setProposedRole(e.target.value)}
              placeholder="e.g. Frontend Developer, UI/UX Designer, Backend"
            />
          </Field>
        )}
        <Field label="Pitch / message (optional)" htmlFor={messageId} className="mt-4">
          <Textarea
            id={messageId}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="I've built React & Node.js apps and would love to help build the MVP…"
          />
        </Field>
      </Modal>
    </>
  );
}
