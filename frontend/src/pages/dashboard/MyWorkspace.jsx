import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import CreateProjectModal from '../../components/CreateProjectModal.jsx';
import InviteModal from '../../components/InviteModal.jsx';
import useFetch from '../../hooks/useFetch.js';
import client from '../../api/client.js';
import { IDEA_CATEGORIES, IDEA_STAGES, PROJECT_STATUSES, labelFor } from '../../utils/constants.js';
import { PlusIcon } from '../../components/ui/Icons.jsx';

const TABS = [
  { id: 'projects', label: 'My Projects & Teams' },
  { id: 'ideas', label: 'My Ideas' },
  { id: 'collaboration', label: 'Invites & Requests' },
  { id: 'bookmarks', label: 'Saved Bookmarks' },
];

export default function MyWorkspace() {
  const { user } = useAuth();
  const [tab, setTab] = useState('projects');
  const [createOpen, setCreateOpen] = useState(false);
  const [inviteProjectId, setInviteProjectId] = useState(null);
  const [busyId, setBusyId] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const { data: projects, loading: loadingProj, refetch: refetchProj } = useFetch('/projects/mine');
  const { data: ideas, loading: loadingIdeas, refetch: refetchIdeas } = useFetch('/ideas/mine');
  const { data: myRequests, loading: loadingMine, refetch: refetchMine } = useFetch('/requests/mine');
  const { data: incoming, loading: loadingInc, refetch: refetchInc } = useFetch('/requests/incoming');
  const { data: bookmarks, loading: loadingBm } = useFetch('/bookmarks');

  const myProjList = projects ?? [];
  const myIdeasList = ideas ?? [];
  const invitations = (myRequests ?? []).filter((r) => r.type === 'INVITE');
  const sentRequests = (myRequests ?? []).filter((r) => r.type !== 'INVITE');
  const incomingList = incoming ?? [];

  function refetchAll() {
    refetchProj();
    refetchIdeas();
    refetchMine();
    refetchInc();
  }

  async function respondInvite(id, action) {
    setBusyId(id);
    setErr('');
    setMsg('');
    try {
      const res = await client.post(`/requests/${id}/respond`, { action });
      setMsg(res.data.message);
      refetchAll();
    } catch (e) {
      setErr(e.userMessage);
    } finally {
      setBusyId('');
    }
  }

  async function reviewRequest(id, action) {
    setBusyId(id);
    setErr('');
    setMsg('');
    try {
      const res = await client.post(`/requests/${id}/review`, { action });
      setMsg(res.data.message);
      refetchAll();
    } catch (e) {
      setErr(e.userMessage);
    } finally {
      setBusyId('');
    }
  }

  async function deleteProject(projectId, name) {
    if (!window.confirm(`Delete project "${name}"? This cannot be undone.`)) return;
    setBusyId(projectId);
    setErr('');
    setMsg('');
    try {
      await client.delete(`/projects/${projectId}`);
      setMsg(`Deleted "${name}".`);
      refetchAll();
    } catch (e) {
      setErr(e.userMessage);
    } finally {
      setBusyId('');
    }
  }

  const pendingBadgeCount =
    invitations.filter((i) => i.status === 'PENDING').length +
    incomingList.filter((r) => r.status === 'PENDING').length;

  return (
    <div>
      <PageHeader
        eyebrow="My Workspace"
        title="Projects, teams, and collaboration inbox"
        description="Manage the teams you lead, track ideas you've shared, and respond to invitations and join requests."
      />

      <div className="container-page py-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap gap-2" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  tab === t.id
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{t.label}</span>
                {t.id === 'collaboration' && pendingBadgeCount > 0 && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${tab === t.id ? 'bg-white text-blue-600' : 'bg-blue-100 text-blue-700'}`}>
                    {pendingBadgeCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <Link to="/ideas/submit" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>+ New Idea</Link>
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <PlusIcon className="size-4" />
              <span>New Project</span>
            </Button>
          </div>
        </div>

        {msg && <Alert variant="success" className="mt-5">{msg}</Alert>}
        {err && <Alert variant="error" className="mt-5">{err}</Alert>}

        {/* Projects Tab */}
        {tab === 'projects' && (
          <div className="mt-6">
            {loadingProj ? (
              <LoadingState label="Loading your projects…" />
            ) : myProjList.length === 0 ? (
              <EmptyState
                title="No active projects yet"
                description="Create a project directly, convert one of your ideas, or join an open team."
                action={<Button size="sm" onClick={() => setCreateOpen(true)}>Create your first project</Button>}
              />
            ) : (
              <div className="grid gap-5 md:grid-cols-2">
                {myProjList.map((p) => {
                  const isLead =
                    p.leadId === user?.id ||
                    (p.members ?? []).some((m) => m.userId === user?.id && m.role === 'LEAD');
                  return (
                    <Card key={p.id} className="flex flex-col justify-between">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-1.5">
                            <Badge status={p.status}>{labelFor(PROJECT_STATUSES, p.status)}</Badge>
                            <Badge variant="info">{labelFor(IDEA_CATEGORIES, p.category)}</Badge>
                          </div>
                          {isLead && <Badge variant="dark">Project Lead</Badge>}
                        </div>
                        <h2 className="mt-3 text-lg font-bold text-slate-900">
                          <Link to={`/projects/${p.id}`} className="hover:text-blue-600">{p.name}</Link>
                        </h2>
                        <p className="mt-1 line-clamp-2 text-sm text-slate-500">{p.description}</p>

                        <div className="mt-4">
                          <div className="flex justify-between text-xs text-slate-500">
                            <span>Progress</span><span>{p.progress ?? 0}%</span>
                          </div>
                          <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                            <div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${p.progress ?? 0}%` }} />
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                          {(p.members ?? []).slice(0, 5).map((m) => (
                            <div key={m.id} className="flex items-center gap-1.5 rounded-full bg-slate-100 py-0.5 pl-1 pr-2.5 text-xs text-slate-700">
                              <Avatar name={m.user?.name} src={m.user?.avatarUrl} size="xs" />
                              <span>{m.user?.name?.split(' ')[0]}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                        <span className="text-xs text-slate-500">{p._count?.updates ?? 0} updates</span>
                        <div className="flex flex-wrap gap-2">
                          {isLead && (
                            <>
                              <Button size="sm" variant="outline" onClick={() => setInviteProjectId(p.id)}>
                                Invite
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-rose-600"
                                isLoading={busyId === p.id}
                                onClick={() => deleteProject(p.id, p.name)}
                              >
                                Delete
                              </Button>
                            </>
                          )}
                          <Link to={`/projects/${p.id}`} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                            Open Workspace →
                          </Link>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Ideas Tab */}
        {tab === 'ideas' && (
          <div className="mt-6">
            {loadingIdeas ? (
              <LoadingState label="Loading your ideas…" />
            ) : myIdeasList.length === 0 ? (
              <EmptyState
                title="No ideas published yet"
                description="Share a concept to get feedback and recruit early collaborators."
                action={<Link to="/ideas/submit" className={buttonStyles({ size: 'sm' })}>Publish an idea</Link>}
              />
            ) : (
              <div className="grid gap-4">
                {myIdeasList.map((idea) => (
                  <Card key={idea.id} className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap gap-2">
                        <Badge variant="info">{labelFor(IDEA_CATEGORIES, idea.category)}</Badge>
                        <Badge variant="default">{labelFor(IDEA_STAGES, idea.currentStage)}</Badge>
                        {idea.project && <Badge variant="success">Linked to project</Badge>}
                      </div>
                      <h2 className="mt-2 text-base font-bold text-slate-900">
                        <Link to={`/ideas/${idea.id}`} className="hover:text-blue-600">{idea.title}</Link>
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {idea.likeCount ?? 0} likes · {idea._count?.comments ?? 0} comments · {idea._count?.joinRequests ?? 0} requests
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Link to={`/ideas/edit/${idea.id}`} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>Edit</Link>
                      <Link to={`/ideas/${idea.id}`} className={buttonStyles({ size: 'sm' })}>Manage →</Link>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Collaboration Tab */}
        {tab === 'collaboration' && (
          <div className="mt-6 space-y-8">
            <section>
              <h2 className="text-base font-bold text-slate-900">Invitations Received ({invitations.length})</h2>
              {loadingMine ? (
                <LoadingState label="Loading invitations…" />
              ) : invitations.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No collaboration invitations yet.</p>
              ) : (
                <div className="mt-3 grid gap-3">
                  {invitations.map((inv) => (
                    <Card key={inv.id} className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap gap-2">
                          <Badge status={inv.status}>{inv.status}</Badge>
                          {inv.proposedRole && <Badge variant="info">{inv.proposedRole}</Badge>}
                        </div>
                        <p className="mt-2 font-bold text-slate-900">{inv.project?.name || inv.idea?.title}</p>
                        <p className="text-xs text-slate-500">
                          From {inv.invitedBy?.name || 'Project Lead'} · “{inv.message}”
                        </p>
                      </div>
                      {inv.status === 'PENDING' ? (
                        <div className="flex gap-2">
                          <Button size="sm" isLoading={busyId === inv.id} onClick={() => respondInvite(inv.id, 'ACCEPT')}>Accept</Button>
                          <Button size="sm" variant="secondary" isLoading={busyId === inv.id} onClick={() => respondInvite(inv.id, 'DECLINE')}>Decline</Button>
                        </div>
                      ) : (
                        <Link to={inv.project ? `/projects/${inv.project.id}` : `/ideas/${inv.idea?.id}`} className="text-xs font-semibold text-blue-600 hover:underline">
                          View →
                        </Link>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">Applicants for Your Projects &amp; Ideas ({incomingList.length})</h2>
              {loadingInc ? (
                <LoadingState label="Loading incoming requests…" />
              ) : incomingList.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">No incoming collaboration requests yet.</p>
              ) : (
                <div className="mt-3 grid gap-3">
                  {incomingList.map((r) => (
                    <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar name={r.applicant?.name} src={r.applicant?.avatarUrl} size="md" />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link to={`/u/${r.applicant?.username || r.applicant?.id}`} className="text-sm font-bold text-slate-900 hover:text-blue-600">
                              {r.applicant?.name}
                            </Link>
                            <Badge status={r.status}>{r.status}</Badge>
                          </div>
                          <p className="text-xs text-slate-600">
                            For <strong>{r.project?.name || r.idea?.title}</strong>
                            {r.proposedRole ? ` · Role: ${r.proposedRole}` : ''}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">“{r.message}”</p>
                        </div>
                      </div>
                      {r.status === 'PENDING' && (
                        <div className="flex gap-2">
                          <Button size="sm" isLoading={busyId === r.id} onClick={() => reviewRequest(r.id, 'APPROVE')}>Approve</Button>
                          <Button size="sm" variant="secondary" isLoading={busyId === r.id} onClick={() => reviewRequest(r.id, 'REJECT')}>Decline</Button>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </section>

            <section>
              <h2 className="text-base font-bold text-slate-900">Requests You Sent ({sentRequests.length})</h2>
              {sentRequests.length === 0 ? (
                <p className="mt-2 text-sm text-slate-500">You haven&apos;t requested to join any teams yet.</p>
              ) : (
                <div className="mt-3 grid gap-3">
                  {sentRequests.map((r) => (
                    <Card key={r.id} className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <Badge status={r.status}>{r.status}</Badge>
                        <p className="mt-1.5 font-bold text-slate-900">{r.project?.name || r.idea?.title}</p>
                        <p className="text-xs text-slate-500">{r.message}</p>
                      </div>
                      <Link
                        to={r.project ? `/projects/${r.project.id}` : `/ideas/${r.idea?.id}`}
                        className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                      >
                        View
                      </Link>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* Bookmarks Tab */}
        {tab === 'bookmarks' && (
          <div className="mt-6 space-y-6">
            {loadingBm ? (
              <LoadingState label="Loading saved items…" />
            ) : (
              <>
                {(bookmarks?.projects ?? []).length === 0 && (bookmarks?.ideas ?? []).length === 0 && (bookmarks?.posts ?? []).length === 0 ? (
                  <EmptyState
                    title="No bookmarks yet"
                    description="Bookmark interesting ideas, projects, and community discussions to revisit them anytime."
                    action={<Link to="/ideas" className={buttonStyles({ size: 'sm' })}>Explore Ideas</Link>}
                  />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {(bookmarks?.projects ?? []).map((p) => (
                      <Card key={p.id} interactive as={Link} to={`/projects/${p.id}`}>
                        <Badge status={p.status}>{labelFor(PROJECT_STATUSES, p.status)}</Badge>
                        <h3 className="mt-2 font-bold text-slate-900">{p.name}</h3>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.description}</p>
                      </Card>
                    ))}
                    {(bookmarks?.ideas ?? []).map((i) => (
                      <Card key={i.id} interactive as={Link} to={`/ideas/${i.id}`}>
                        <Badge variant="info">{labelFor(IDEA_CATEGORIES, i.category)}</Badge>
                        <h3 className="mt-2 font-bold text-slate-900">{i.title}</h3>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">{i.problemStatement}</p>
                      </Card>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={refetchProj}
      />

      <InviteModal
        open={Boolean(inviteProjectId)}
        onClose={() => setInviteProjectId(null)}
        preselectedProjectId={inviteProjectId}
        onInvited={refetchAll}
      />
    </div>
  );
}
