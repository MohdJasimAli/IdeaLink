import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import InviteModal from '../../components/InviteModal.jsx';
import CreateProjectModal from '../../components/CreateProjectModal.jsx';
import useFetch from '../../hooks/useFetch.js';
import client from '../../api/client.js';
import { IDEA_CATEGORIES, IDEA_STAGES, PROJECT_STATUSES, labelFor } from '../../utils/constants.js';
import { BellIcon, FolderIcon, LightbulbIcon, PlusIcon, UsersIcon } from '../../components/ui/Icons.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, refetch } = useFetch('/dashboard');
  const [inviteTarget, setInviteTarget] = useState(null);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [banner, setBanner] = useState('');

  if (loading && !data) {
    return <div className="container-page py-16"><LoadingState label="Loading your IdeaLink dashboard…" /></div>;
  }

  const stats = data?.stats ?? {};
  const invitations = data?.invitations ?? [];
  const incomingRequests = data?.incomingRequests ?? [];
  const myProjects = data?.myProjects ?? [];
  const recommendedProjects = data?.recommendedProjects ?? [];
  const trendingIdeas = data?.trendingIdeas ?? [];
  const recentProjects = data?.recentProjects ?? [];
  const suggestedCollaborators = data?.suggestedCollaborators ?? [];
  const recentNotifications = data?.recentNotifications ?? [];
  const announcements = data?.announcements ?? [];

  async function respondInvite(id, action) {
    setActionBusy(id);
    setBanner('');
    try {
      const res = await client.post(`/requests/${id}/respond`, { action });
      setBanner(res.data.message);
      refetch();
    } catch (err) {
      setBanner(err.userMessage);
    } finally {
      setActionBusy('');
    }
  }

  async function reviewIncoming(id, action) {
    setActionBusy(id);
    setBanner('');
    try {
      const res = await client.post(`/requests/${id}/review`, { action });
      setBanner(res.data.message);
      refetch();
    } catch (err) {
      setBanner(err.userMessage);
    } finally {
      setActionBusy('');
    }
  }

  return (
    <div className="container-page py-8 sm:py-10">
      {/* Header + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Dashboard</p>
          <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {[user?.college, user?.department, user?.year].filter(Boolean).join(' · ') || 'Complete your profile to get better project & teammate matches.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/ideas/submit" className={buttonStyles({ size: 'sm' })}>
            <PlusIcon className="size-4" />
            <span>New Idea</span>
          </Link>
          <Button variant="secondary" size="sm" onClick={() => setCreateProjectOpen(true)}>
            <FolderIcon className="size-4" />
            <span>New Project</span>
          </Button>
          <Link to="/collaborators" className={buttonStyles({ variant: 'outline', size: 'sm' })}>
            <UsersIcon className="size-4" />
            <span>Find Teammates</span>
          </Link>
        </div>
      </div>

      {error && <Alert variant="warning" className="mt-6">{error}</Alert>}
      {banner && <Alert variant="info" className="mt-6">{banner}</Alert>}

      {/* Admin Announcements */}
      {announcements.length > 0 && (
        <section className="mt-6" aria-label="Platform announcements">
          <div className="grid gap-3 md:grid-cols-2">
            {announcements.map((ann) => (
              <Card
                key={ann.id}
                padded={false}
                className={`p-4 ${ann.isPinned ? 'bg-blue-50/70 ring-blue-200' : 'bg-white'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={ann.isPinned ? 'info' : 'default'}>
                      {ann.isPinned ? 'Pinned Announcement' : 'Announcement'}
                    </Badge>
                    <h2 className="text-sm font-bold text-slate-900">{ann.title}</h2>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(ann.publishedAt || ann.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{ann.body}</p>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Profile completion nudge if user hasn't added skills */}
      {user && (!Array.isArray(user.skills) || user.skills.length === 0) && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blue-50/80 px-5 py-4 ring-1 ring-blue-200/80">
          <div>
            <p className="text-sm font-bold text-slate-900">Add your technical skills for tailored matches</p>
            <p className="text-xs text-slate-600">Adding skills improves project recommendations and helps collaborators find you.</p>
          </div>
          <Link to="/settings" className={buttonStyles({ size: 'sm' })}>Complete profile</Link>
        </div>
      )}

      {/* Key Metrics */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card padded={false} className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Projects</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{stats.myProjectsCount ?? 0}</p>
          <Link to="/workspace" className="mt-2 inline-block text-xs font-semibold text-blue-600 hover:underline">
            Open workspace →
          </Link>
        </Card>
        <Card padded={false} className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Published Ideas</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{stats.myIdeasCount ?? 0}</p>
          <Link to="/ideas/my" className="mt-2 inline-block text-xs font-semibold text-blue-600 hover:underline">
            Manage ideas →
          </Link>
        </Card>
        <Card padded={false} className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Invites &amp; Requests</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">
            {(stats.pendingInvitationsCount ?? 0) + (stats.incomingRequestsCount ?? 0)}
          </p>
          <Link to="/workspace" className="mt-2 inline-block text-xs font-semibold text-blue-600 hover:underline">
            Review inbox →
          </Link>
        </Card>
        <Card padded={false} className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Unread Alerts</p>
          <p className="mt-1.5 text-2xl font-extrabold text-slate-900">{stats.unreadNotifications ?? 0}</p>
          <Link to="/notifications" className="mt-2 inline-block text-xs font-semibold text-blue-600 hover:underline">
            View notifications →
          </Link>
        </Card>
      </div>

      {/* Main 2-column grid */}
      <div className="mt-8 grid gap-8 lg:grid-cols-3">
        {/* Primary Column (2/3) */}
        <div className="space-y-8 lg:col-span-2">
          {/* Collaboration Invitations & Incoming Requests */}
          {(invitations.length > 0 || incomingRequests.length > 0) && (
            <Card>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">Collaboration Invitations &amp; Requests</h2>
                <Link to="/workspace" className="text-xs font-semibold text-blue-600 hover:underline">
                  View all in Workspace →
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {invitations.map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-blue-50/50 p-3.5 ring-1 ring-blue-200/70">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="info">Invitation</Badge>
                        {inv.proposedRole && <Badge variant="default">{inv.proposedRole}</Badge>}
                      </div>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {inv.project?.name || inv.idea?.title}
                      </p>
                      <p className="text-xs text-slate-600">
                        Invited by {inv.invitedBy?.name || 'Project Lead'} · “{inv.message}”
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" isLoading={actionBusy === inv.id} onClick={() => respondInvite(inv.id, 'ACCEPT')}>
                        Accept
                      </Button>
                      <Button size="sm" variant="secondary" isLoading={actionBusy === inv.id} onClick={() => respondInvite(inv.id, 'DECLINE')}>
                        Decline
                      </Button>
                    </div>
                  </div>
                ))}

                {incomingRequests.map((req) => (
                  <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={req.applicant?.name} src={req.applicant?.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">
                          {req.applicant?.name}{' '}
                          <span className="font-normal text-slate-500">wants to join</span>{' '}
                          {req.project?.name || req.idea?.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {req.proposedRole ? `Role: ${req.proposedRole} · ` : ''}{req.message}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button size="sm" isLoading={actionBusy === req.id} onClick={() => reviewIncoming(req.id, 'APPROVE')}>
                        Approve
                      </Button>
                      <Button size="sm" variant="secondary" isLoading={actionBusy === req.id} onClick={() => reviewIncoming(req.id, 'REJECT')}>
                        Decline
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Your Active Projects */}
          <section>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Your Active Projects</h2>
              <Link to="/workspace" className="text-xs font-semibold text-blue-600 hover:underline">Manage workspace →</Link>
            </div>
            {myProjects.length === 0 ? (
              <Card className="mt-3 text-center">
                <p className="text-sm font-semibold text-slate-800">You aren&apos;t part of a project team yet</p>
                <p className="mt-1 text-xs text-slate-500">Launch your own project or request to join an open community build.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={() => setCreateProjectOpen(true)}>Create project</Button>
                  <Link to="/projects" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>Browse projects</Link>
                </div>
              </Card>
            ) : (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {myProjects.map((p) => (
                  <Card key={p.id} interactive as={Link} to={`/projects/${p.id}`} className="flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <Badge status={p.status}>{labelFor(PROJECT_STATUSES, p.status)}</Badge>
                        {p.leadId === user?.id && <Badge variant="info">Lead</Badge>}
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-slate-900">{p.name}</h3>
                    </div>
                    <div className="mt-4">
                      <div className="flex justify-between text-xs text-slate-500">
                        <span>{p._count?.members ?? 1} member(s)</span>
                        <span>{p.progress ?? 0}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-slate-100">
                        <div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${p.progress ?? 0}%` }} />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Recommended Projects */}
          <section>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Recommended Projects</h2>
              <Link to="/projects" className="text-xs font-semibold text-blue-600 hover:underline">Explore all →</Link>
            </div>
            {recommendedProjects.length === 0 ? (
              <Card className="mt-3 text-sm text-slate-500">No open projects to recommend right now.</Card>
            ) : (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {recommendedProjects.map((p) => (
                  <Card key={p.id} interactive as={Link} to={`/projects/${p.id}`} className="flex flex-col">
                    <div className="flex items-center justify-between gap-2">
                      <Badge status={p.status}>{labelFor(PROJECT_STATUSES, p.status)}</Badge>
                      {p.matchScore > 0 && <Badge variant="success">Skill match</Badge>}
                    </div>
                    <h3 className="mt-2.5 text-base font-bold text-slate-900">{p.name}</h3>
                    <p className="mt-1 line-clamp-2 flex-1 text-xs leading-relaxed text-slate-500">{p.description}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {(p.requiredSkills?.length ? p.requiredSkills : p.technologies ?? []).slice(0, 3).map((s) => (
                        <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{s}</span>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Trending Ideas */}
          <section>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Trending Ideas</h2>
              <Link to="/ideas" className="text-xs font-semibold text-blue-600 hover:underline">Explore Ideas Hub →</Link>
            </div>
            {trendingIdeas.length === 0 ? (
              <Card className="mt-3 text-sm text-slate-500">No ideas published yet. Share the first one!</Card>
            ) : (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {trendingIdeas.slice(0, 4).map((idea) => (
                  <Card key={idea.id} interactive as={Link} to={`/ideas/${idea.id}`} className="flex flex-col">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="info">{labelFor(IDEA_CATEGORIES, idea.category)}</Badge>
                      <Badge variant="default">{labelFor(IDEA_STAGES, idea.currentStage)}</Badge>
                    </div>
                    <h3 className="mt-2.5 text-base font-bold text-slate-900">{idea.title}</h3>
                    <p className="mt-1 line-clamp-2 flex-1 text-xs text-slate-500">{idea.problemStatement}</p>
                    <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                      <span>by {idea.submitter?.name}</span>
                      <span>{idea.likeCount ?? 0} likes · {idea._count?.comments ?? 0} comments</span>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sidebar Column (1/3) */}
        <aside className="space-y-6">
          {/* Suggested Collaborators */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Suggested Collaborators</h2>
              <Link to="/collaborators" className="text-xs font-semibold text-blue-600 hover:underline">See all</Link>
            </div>
            <div className="mt-4 space-y-3.5">
              {suggestedCollaborators.length === 0 ? (
                <p className="text-xs text-slate-500">No collaborators found yet.</p>
              ) : (
                suggestedCollaborators.map((c) => (
                  <div key={c.id} className="flex items-start justify-between gap-2.5">
                    <Link to={`/u/${c.username || c.id}`} className="flex min-w-0 items-center gap-2.5 group">
                      <Avatar name={c.name} src={c.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-blue-600">{c.name}</p>
                        <p className="truncate text-xs text-slate-500">
                          {(c.skills ?? []).slice(0, 2).join(', ') || c.department || 'Builder'}
                        </p>
                      </div>
                    </Link>
                    <Button size="sm" variant="secondary" onClick={() => setInviteTarget(c)}>
                      Invite
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>

          {/* Recently Published Projects */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Recently Published</h2>
              <Link to="/projects" className="text-xs font-semibold text-blue-600 hover:underline">Browse</Link>
            </div>
            <ul className="mt-4 space-y-3">
              {recentProjects.length === 0 ? (
                <li className="text-xs text-slate-500">No recent projects yet.</li>
              ) : (
                recentProjects.map((p) => (
                  <li key={p.id}>
                    <Link to={`/projects/${p.id}`} className="block rounded-xl p-2.5 transition hover:bg-slate-50">
                      <p className="text-sm font-semibold text-slate-900">{p.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {labelFor(PROJECT_STATUSES, p.status)} · {p._count?.members ?? 1} member(s)
                      </p>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </Card>

          {/* Notifications & Activity */}
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-base font-bold text-slate-900">
                <BellIcon className="size-4 text-blue-600" />
                <span>Recent Activity</span>
              </h2>
              <Link to="/notifications" className="text-xs font-semibold text-blue-600 hover:underline">All</Link>
            </div>
            <ul className="mt-4 space-y-3">
              {recentNotifications.length === 0 ? (
                <li className="text-xs text-slate-500">You&apos;re all caught up — no recent notifications.</li>
              ) : (
                recentNotifications.map((n) => (
                  <li key={n.id} className="text-xs">
                    <Link
                      to={n.link || '/notifications'}
                      className={`block rounded-xl p-2.5 transition hover:bg-slate-50 ${!n.isRead ? 'bg-blue-50/60 ring-1 ring-blue-100' : ''}`}
                    >
                      <p className="font-semibold text-slate-900">{n.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-slate-600">{n.message}</p>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </Card>

          {/* Quick links */}
          <Card tone="muted" padded={false} className="p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Quick shortcuts</h3>
            <div className="mt-2.5 flex flex-col gap-1.5 text-sm">
              <Link to="/community" className="flex items-center gap-2 rounded-lg px-2 py-1.5 font-medium text-slate-700 hover:bg-white">
                <LightbulbIcon className="size-4 text-blue-600" />
                <span>Community Discussions</span>
              </Link>
              <Link to="/profile" className="flex items-center gap-2 rounded-lg px-2 py-1.5 font-medium text-slate-700 hover:bg-white">
                <UsersIcon className="size-4 text-blue-600" />
                <span>View Public Portfolio</span>
              </Link>
            </div>
          </Card>
        </aside>
      </div>

      <InviteModal
        open={Boolean(inviteTarget)}
        onClose={() => setInviteTarget(null)}
        targetUser={inviteTarget}
        onInvited={refetch}
      />

      <CreateProjectModal
        open={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
        onCreated={refetch}
      />
    </div>
  );
}
