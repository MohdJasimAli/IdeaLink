import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Field from '../../components/ui/Field.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import useFetch from '../../hooks/useFetch.js';
import client from '../../api/client.js';
import { PROJECT_STATUSES, IDEA_CATEGORIES, labelFor } from '../../utils/constants.js';
import { normalizeUrl, safeHref } from '../../utils/url.js';
import InterestButton from '../../components/InterestButton.jsx';
import ReactionBar from '../../components/ReactionBar.jsx';
import CommentsSection from '../../components/CommentsSection.jsx';
import InviteModal from '../../components/InviteModal.jsx';
import usePageSeo from '../../hooks/usePageSeo.js';
import ProjectSchema from '../../components/ProjectSchema.jsx';

function Section({ title, children }) {
  return (
    <div>
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{children}</div>
    </div>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: p, loading, error, refetch } = useFetch(`/projects/${id}`);
  usePageSeo({ title: p?.name, description: p?.description });

  const [inviteOpen, setInviteOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const [updateForm, setUpdateForm] = useState({ title: '', body: '' });
  const [editForm, setEditForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');

  if (loading) return <div className="container-page py-16"><LoadingState label="Loading project…" /></div>;
  if (error || !p) {
    return (
      <div className="container-page py-16">
        <EmptyState title={error === 'Project not found' ? 'Project not found' : 'Could not load project'} description={error}>
          <Link to="/projects" className={buttonStyles({ variant: 'secondary' })}>Back to projects</Link>
        </EmptyState>
      </div>
    );
  }

  // Only the project lead can update progress, edit project, manage team, or invite collaborators.
  const isLead = p.viewerIsLead;
  const isAdmin = user?.role === 'ADMIN';
  const canPostUpdate = isLead || p.viewerIsMember;
  const pendingRequests = (p.joinRequests ?? []).filter((r) => r.status === 'PENDING' && r.type !== 'INVITE');

  function openEditModal() {
    setEditForm({
      name: p.name ?? '',
      description: p.description ?? '',
      status: p.status ?? 'TEAM_FORMATION',
      progress: p.progress ?? 0,
      githubUrl: p.githubUrl ?? '',
      demoUrl: p.demoUrl ?? '',
      coverImage: p.coverImage ?? '',
      hackathonTag: p.hackathonTag ?? '',
      technologiesText: (p.technologies ?? []).join(', '),
      requiredSkillsText: (p.requiredSkills ?? []).join(', '),
      openToCollaboration: p.openToCollaboration ?? true,
    });
    setActionErr('');
    setEditOpen(true);
  }

  async function saveEdit(e) {
    e.preventDefault();
    setBusy(true);
    setActionErr('');
    try {
      const arr = (s) => s.split(',').map((x) => x.trim()).filter(Boolean);
      await client.patch(`/projects/${p.id}`, {
        name: editForm.name.trim(),
        description: editForm.description.trim(),
        status: editForm.status,
        progress: Number(editForm.progress) || 0,
        githubUrl: normalizeUrl(editForm.githubUrl),
        demoUrl: normalizeUrl(editForm.demoUrl),
        coverImage: normalizeUrl(editForm.coverImage),
        hackathonTag: editForm.hackathonTag.trim(),
        technologies: arr(editForm.technologiesText),
        requiredSkills: arr(editForm.requiredSkillsText),
        openToCollaboration: editForm.openToCollaboration,
      });
      setActionMsg('Project updated.');
      setEditOpen(false);
      refetch();
    } catch (err) {
      setActionErr(err.userMessage);
    } finally {
      setBusy(false);
    }
  }

  async function postUpdate(e) {
    e.preventDefault();
    setBusy(true);
    setActionErr('');
    try {
      await client.post(`/projects/${p.id}/updates`, updateForm);
      setUpdateForm({ title: '', body: '' });
      setUpdateOpen(false);
      setActionMsg('Progress update published.');
      refetch();
    } catch (err) {
      setActionErr(err.userMessage);
    } finally {
      setBusy(false);
    }
  }

  async function reviewRequest(requestId, action) {
    setBusy(true);
    setActionErr('');
    try {
      const res = await client.post(`/requests/${requestId}/review`, { action });
      setActionMsg(res.data.message);
      refetch();
    } catch (err) {
      setActionErr(err.userMessage);
    } finally {
      setBusy(false);
    }
  }

  async function updateMember(userId, patch) {
    setBusy(true);
    setActionErr('');
    try {
      await client.patch(`/projects/${p.id}/members/${userId}/role`, patch);
      setActionMsg('Team member updated.');
      refetch();
    } catch (err) {
      setActionErr(err.userMessage);
    } finally {
      setBusy(false);
    }
  }

  async function removeMember(userId) {
    setBusy(true);
    setActionErr('');
    try {
      const res = await client.delete(`/projects/${p.id}/members/${userId}`);
      setActionMsg(res.data.message);
      refetch();
    } catch (err) {
      setActionErr(err.userMessage);
    } finally {
      setBusy(false);
    }
  }

  async function deleteProject() {
    if (!window.confirm(`Delete project "${p.name}"? This will permanently remove the project and its updates.`)) return;
    setBusy(true);
    setActionErr('');
    try {
      await client.delete(`/projects/${p.id}`);
      navigate('/workspace', { replace: true });
    } catch (err) {
      setActionErr(err.userMessage);
      setBusy(false);
    }
  }

  return (
    <>
      <ProjectSchema project={p} />
      <div className="container-page max-w-6xl py-10">
        <Link to="/projects" className="text-sm font-semibold text-blue-600 hover:underline">← All projects</Link>

        {p.coverImage && (
          <div className="mt-4 h-56 overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200 sm:h-72">
            <img src={p.coverImage} alt={p.name} className="size-full object-cover" />
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge status={p.status}>{labelFor(PROJECT_STATUSES, p.status)}</Badge>
            <Badge variant="info">{labelFor(IDEA_CATEGORIES, p.category)}</Badge>
            {p.openToCollaboration !== false && <Badge variant="success" dot>Open to collaborate</Badge>}
            {p.hackathonTag && <Badge variant="default">{p.hackathonTag}</Badge>}
          </div>
          <ReactionBar
            targetType="PROJECT"
            targetId={p.id}
            initialLikes={p.likeCount ?? 0}
            initialLiked={p.myLike}
            initialBookmarked={p.myBookmark}
            commentCount={p._count?.comments ?? 0}
            onCommentClick={() => document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' })}
          />
        </div>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900 sm:text-4xl">{p.name}</h1>
            <p className="mt-1.5 text-sm text-slate-500">
              {p.lead ? (
                <>
                  Led by{' '}
                  <Link to={`/u/${p.lead.username || p.lead.id}`} className="font-semibold text-slate-700 hover:text-blue-600">
                    {p.lead.name}
                  </Link>
                  {' · '}
                </>
              ) : ''}
              {p.members?.length ?? 0} team member(s)
              {p.sourceIdea && (
                <>
                  {' · originated from '}
                  <Link to={`/ideas/${p.sourceIdea.id}`} className="font-medium text-blue-600 hover:underline">
                    {p.sourceIdea.title}
                  </Link>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {canPostUpdate && (
              <Button size="sm" variant="secondary" onClick={() => setUpdateOpen(true)}>
                + Post Update
              </Button>
            )}
            {isLead && (
              <>
                <Button size="sm" variant="secondary" onClick={openEditModal}>
                  Edit Project &amp; Progress
                </Button>
                <Button size="sm" variant="outline" onClick={() => setManageOpen(true)}>
                  Manage Team
                </Button>
                <Button size="sm" onClick={() => setInviteOpen(true)}>
                  Invite Collaborator
                </Button>
              </>
            )}
            {(isLead || isAdmin) && (
              <Button size="sm" variant="danger" isLoading={busy} onClick={deleteProject}>
                Delete Project
              </Button>
            )}
          </div>
        </div>

        {actionMsg && <Alert variant="success" className="mt-5">{actionMsg}</Alert>}
        {actionErr && <Alert variant="error" className="mt-5">{actionErr}</Alert>}

        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card><Section title="Overview">{p.description}</Section></Card>
            {p.problem && p.problem !== p.description && (
              <Card><Section title="Problem Statement">{p.problem}</Section></Card>
            )}
            {p.solution && p.solution !== p.description && (
              <Card><Section title="Solution & Approach">{p.solution}</Section></Card>
            )}

            {/* Pending join requests (visible to project lead) */}
            {isLead && pendingRequests.length > 0 && (
              <Card>
                <h2 className="text-base font-bold text-slate-900">
                  Pending Join Requests ({pendingRequests.length})
                </h2>
                <ul className="mt-4 space-y-3">
                  {pendingRequests.map((req) => (
                    <li key={req.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50/40 p-3.5 ring-1 ring-blue-200/70">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={req.applicant?.name} src={req.applicant?.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <Link to={`/u/${req.applicant?.username || req.applicant?.id}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                            {req.applicant?.name}
                          </Link>
                          <p className="text-xs text-slate-600">
                            {req.proposedRole ? `Requested role: ${req.proposedRole} · ` : ''}{req.message}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" isLoading={busy} onClick={() => reviewRequest(req.id, 'APPROVE')}>Approve</Button>
                        <Button size="sm" variant="secondary" isLoading={busy} onClick={() => reviewRequest(req.id, 'REJECT')}>Decline</Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {/* Updates */}
            <Card>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">Progress Timeline</h2>
                {canPostUpdate && (
                  <button type="button" onClick={() => setUpdateOpen(true)} className="text-xs font-semibold text-blue-600 hover:underline">
                    + Add milestone
                  </button>
                )}
              </div>
              {p.updates?.length > 0 ? (
                <ol className="mt-4 space-y-5 border-l-2 border-blue-100 pl-5">
                  {p.updates.map((u) => (
                    <li key={u.id} className="relative">
                      <span className="absolute -left-[25px] top-1.5 size-2.5 rounded-full bg-blue-600" />
                      <p className="text-xs text-slate-500">
                        <time dateTime={u.createdAt}>{new Date(u.createdAt).toLocaleDateString()}</time>
                        {u.author ? ` · ${u.author.name}` : ''}
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">{u.title}</p>
                      <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{u.body}</p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-3 text-sm text-slate-500">No progress updates posted yet.</p>
              )}
            </Card>

            <Card>
              <CommentsSection projectId={p.id} title="Project Discussion" />
            </Card>
          </div>

          <aside className="space-y-6">
            <Card>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Completion Progress</h3>
              <div className="mt-3 h-2 rounded-full bg-slate-100" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow={p.progress ?? 0}>
                <div className="h-2 rounded-full bg-blue-600" style={{ width: `${p.progress ?? 0}%` }} />
              </div>
              <p className="mt-1.5 text-xs font-medium text-slate-500">{p.progress ?? 0}% complete</p>

              <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-500">Technology Stack</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(p.technologies ?? []).length ? (
                  p.technologies.map((t) => (
                    <span key={t} className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{t}</span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400">Not specified</span>
                )}
              </div>

              {(p.requiredSkills ?? []).length > 0 && (
                <>
                  <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-500">Skills Needed</h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {p.requiredSkills.map((s) => (
                      <Badge key={s} variant="info">{s}</Badge>
                    ))}
                  </div>
                </>
              )}

              {(p.githubUrl || p.demoUrl) && (
                <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4">
                  {p.githubUrl && (
                    <a href={safeHref(p.githubUrl)} target="_blank" rel="noopener noreferrer" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                      GitHub Repository ↗
                    </a>
                  )}
                  {p.demoUrl && (
                    <a href={safeHref(p.demoUrl)} target="_blank" rel="noopener noreferrer" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
                      Live Demo ↗
                    </a>
                  )}
                </div>
              )}
            </Card>

            {/* Team Roster */}
            <Card>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Team Members ({p.members?.length ?? 0})
                </h3>
                {isLead && (
                  <button type="button" onClick={() => setManageOpen(true)} className="text-xs font-semibold text-blue-600 hover:underline">
                    Manage
                  </button>
                )}
              </div>
              <ul className="mt-3 space-y-3">
                {(p.members ?? []).map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2">
                    <Link to={`/u/${m.user?.username || m.user?.id}`} className="flex min-w-0 items-center gap-2.5 group">
                      <Avatar name={m.user?.name} src={m.user?.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600">{m.user?.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {m.responsibility || (m.role === 'LEAD' ? 'Project Lead' : 'Contributor')}
                        </p>
                      </div>
                    </Link>
                    {m.role === 'LEAD' && <Badge variant="info">Lead</Badge>}
                  </li>
                ))}
                {(p.members ?? []).length === 0 && (
                  <li className="text-xs text-slate-500">No members listed yet.</li>
                )}
              </ul>
            </Card>

            {/* Collaboration CTA */}
            {!p.viewerIsMember && !p.viewerIsLead && (
              <Card tone="blue">
                <h3 className="text-sm font-bold text-slate-900">Want to join this team?</h3>
                <p className="mt-1 text-xs text-slate-600">
                  {p.openToCollaboration === false
                    ? 'This team is not currently recruiting new collaborators.'
                    : 'Send a collaboration request with your skills and preferred role.'}
                </p>
                {p.openToCollaboration !== false && (
                  <div className="mt-3">
                    <InterestButton idea={p} type="project" size="sm" onSent={refetch} />
                  </div>
                )}
              </Card>
            )}
          </aside>
        </div>
      </div>

      {/* Invite Modal */}
      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        preselectedProjectId={p.id}
        onInvited={refetch}
      />

      {/* Team Manager Modal */}
      <Modal open={manageOpen} onClose={() => setManageOpen(false)} title={`Manage Team · ${p.name}`} size="lg">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-xs text-slate-500">Assign responsibilities, promote co-leads, or invite new contributors.</p>
          <Button size="sm" onClick={() => { setManageOpen(false); setInviteOpen(true); }}>+ Invite</Button>
        </div>
        <ul className="divide-y divide-slate-100">
          {(p.members ?? []).map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-2.5">
                <Avatar name={m.user?.name} src={m.user?.avatarUrl} size="sm" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">{m.user?.name}</p>
                  <p className="text-xs text-slate-500">{m.role}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  defaultValue={m.responsibility || ''}
                  placeholder="Responsibility (e.g. Backend)"
                  className="min-h-9 w-44 text-xs"
                  onBlur={(e) => {
                    const val = e.target.value.trim();
                    if (val !== (m.responsibility || '')) {
                      updateMember(m.userId, { responsibility: val || null });
                    }
                  }}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => updateMember(m.userId, { role: m.role === 'LEAD' ? 'MEMBER' : 'LEAD' })}
                >
                  {m.role === 'LEAD' ? 'Set Member' : 'Make Lead'}
                </Button>
                {m.userId !== user?.id && (
                  <Button size="sm" variant="ghost" className="text-rose-600" disabled={busy} onClick={() => removeMember(m.userId)}>
                    Remove
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Modal>

      {/* Post Update Modal */}
      <Modal
        open={updateOpen}
        onClose={() => setUpdateOpen(false)}
        title="Post Progress Update"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setUpdateOpen(false)}>Cancel</Button>
            <Button
              size="sm"
              isLoading={busy}
              disabled={updateForm.title.trim().length < 3 || updateForm.body.trim().length < 10}
              onClick={postUpdate}
            >
              Publish update
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Milestone title" htmlFor="pu-title" required>
            <Input
              id="pu-title"
              value={updateForm.title}
              onChange={(e) => setUpdateForm({ ...updateForm, title: e.target.value })}
              placeholder="e.g. Alpha API & Auth shipped"
            />
          </Field>
          <Field label="What was built / next steps" htmlFor="pu-body" required>
            <Textarea
              id="pu-body"
              rows={4}
              value={updateForm.body}
              onChange={(e) => setUpdateForm({ ...updateForm, body: e.target.value })}
              placeholder="Share progress, blockers, or demo notes…"
            />
          </Field>
        </div>
      </Modal>

      {/* Edit Project Modal */}
      {editForm && (
        <Modal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          title="Edit Project Details"
          size="lg"
          footer={
            <>
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(false)}>Cancel</Button>
              <Button size="sm" isLoading={busy} onClick={saveEdit}>Save changes</Button>
            </>
          }
        >
          <form onSubmit={saveEdit} className="grid gap-4 sm:grid-cols-2">
            <Field label="Project title" htmlFor="ep-name" className="sm:col-span-2">
              <Input id="ep-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
            </Field>
            <Field label="Status" htmlFor="ep-status">
              <Select id="ep-status" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                {PROJECT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            </Field>
            <Field label="Progress (%)" htmlFor="ep-prog">
              <Input id="ep-prog" type="number" min="0" max="100" value={editForm.progress} onChange={(e) => setEditForm({ ...editForm, progress: e.target.value })} />
            </Field>
            <Field label="Description" htmlFor="ep-desc" className="sm:col-span-2">
              <Textarea id="ep-desc" rows={3} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
            </Field>
            <Field label="Technologies (comma-separated)" htmlFor="ep-tech">
              <Input id="ep-tech" value={editForm.technologiesText} onChange={(e) => setEditForm({ ...editForm, technologiesText: e.target.value })} />
            </Field>
            <Field label="Required skills (comma-separated)" htmlFor="ep-skills">
              <Input id="ep-skills" value={editForm.requiredSkillsText} onChange={(e) => setEditForm({ ...editForm, requiredSkillsText: e.target.value })} />
            </Field>
            <Field label="GitHub URL" htmlFor="ep-gh">
              <Input id="ep-gh" type="text" inputMode="url" value={editForm.githubUrl} onChange={(e) => setEditForm({ ...editForm, githubUrl: e.target.value })} placeholder="https://github.com/..." />
            </Field>
            <Field label="Live Demo URL" htmlFor="ep-demo">
              <Input id="ep-demo" type="text" inputMode="url" value={editForm.demoUrl} onChange={(e) => setEditForm({ ...editForm, demoUrl: e.target.value })} placeholder="https://..." />
            </Field>
            <Field label="Cover Image URL" htmlFor="ep-cover">
              <Input id="ep-cover" type="text" inputMode="url" value={editForm.coverImage} onChange={(e) => setEditForm({ ...editForm, coverImage: e.target.value })} placeholder="https://..." />
            </Field>
            <Field label="Hackathon tag" htmlFor="ep-hack">
              <Input id="ep-hack" value={editForm.hackathonTag} onChange={(e) => setEditForm({ ...editForm, hackathonTag: e.target.value })} />
            </Field>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
              <input
                type="checkbox"
                checked={editForm.openToCollaboration}
                onChange={(e) => setEditForm({ ...editForm, openToCollaboration: e.target.checked })}
                className="size-4 rounded accent-blue-600"
              />
              Open to collaboration
            </label>
          </form>
        </Modal>
      )}
    </>
  );
}
