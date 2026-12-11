import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import InviteModal from '../../components/InviteModal.jsx';
import useFetch from '../../hooks/useFetch.js';
import usePageSeo from '../../hooks/usePageSeo.js';
import { IDEA_CATEGORIES, IDEA_STAGES, PROJECT_STATUSES, labelFor } from '../../utils/constants.js';

export default function Profile() {
  const { idOrUsername } = useParams();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const targetKey = idOrUsername || currentUser?.username || currentUser?.id;

  const { data: profile, loading, error } = useFetch(targetKey ? `/users/${targetKey}` : null);
  const [inviteOpen, setInviteOpen] = useState(false);

  usePageSeo({ title: profile?.name ? `${profile.name} (@${profile.username || 'builder'})` : 'Profile' });

  if (!targetKey) {
    return <div className="container-page py-16"><LoadingState label="Loading profile…" /></div>;
  }

  if (loading) return <div className="container-page py-16"><LoadingState label="Loading profile…" /></div>;
  if (error || !profile) {
    return (
      <div className="container-page py-16">
        <EmptyState title="Profile not found" description={error || 'This student profile does not exist.'}>
          <Link to="/collaborators" className={buttonStyles({ variant: 'secondary' })}>Browse Collaborators</Link>
        </EmptyState>
      </div>
    );
  }

  const isMe = currentUser?.id === profile.id;
  const ideas = profile.ideas ?? [];
  const projects = profile.projects ?? [];
  const achievements = Array.isArray(profile.achievements) ? profile.achievements : [];

  return (
    <div className="container-page max-w-6xl py-10">
      {/* Header Banner Card */}
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex flex-wrap items-start gap-5">
            <Avatar name={profile.name} src={profile.avatarUrl} size="2xl" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">{profile.name}</h1>
                {profile.openToCollaborate !== false && <Badge variant="success" dot>Open to collaborate</Badge>}
                {profile.hackathonReady && <Badge variant="info">Hackathon ready</Badge>}
              </div>
              {profile.username && <p className="mt-0.5 text-sm font-medium text-slate-500">@{profile.username}</p>}
              <p className="mt-1.5 text-sm text-slate-600">
                {[profile.college, profile.department, profile.year].filter(Boolean).join(' · ') || 'Creator & Innovator'}
              </p>

              <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
                {profile.githubUrl && (
                  <a href={profile.githubUrl} target="_blank" rel="noopener noreferrer" className="text-slate-700 hover:text-blue-600 hover:underline">
                    GitHub ↗
                  </a>
                )}
                {profile.linkedinUrl && (
                  <a href={profile.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-slate-700 hover:text-blue-600 hover:underline">
                    LinkedIn ↗
                  </a>
                )}
                {profile.portfolioUrl && (
                  <a href={profile.portfolioUrl} target="_blank" rel="noopener noreferrer" className="text-slate-700 hover:text-blue-600 hover:underline">
                    Portfolio ↗
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {isMe ? (
              <Link to="/settings" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                Edit Profile
              </Link>
            ) : (
              <Button
                size="sm"
                onClick={() => {
                  if (!currentUser) navigate('/login', { state: { from: `/u/${profile.username || profile.id}` } });
                  else setInviteOpen(true);
                }}
              >
                Invite to Collaborate
              </Button>
            )}
          </div>
        </div>

        {profile.bio && (
          <p className="mt-5 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
            {profile.bio}
          </p>
        )}
      </Card>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {/* Left Sidebar */}
        <aside className="space-y-6">
          <Card>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Technical Skills</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(profile.skills ?? []).length ? (
                profile.skills.map((s) => (
                  <span key={s} className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{s}</span>
                ))
              ) : (
                <p className="text-xs text-slate-400">No skills listed yet.</p>
              )}
            </div>

            <h2 className="mt-6 text-xs font-bold uppercase tracking-wider text-slate-500">Interests</h2>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(profile.interests ?? []).length ? (
                profile.interests.map((i) => (
                  <span key={i} className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{i}</span>
                ))
              ) : (
                <p className="text-xs text-slate-400">No interests listed yet.</p>
              )}
            </div>
          </Card>

          <Card>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">Achievements</h2>
            {achievements.length ? (
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {achievements.map((a, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-blue-600" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-400">No achievements added yet.</p>
            )}
          </Card>
        </aside>

        {/* Main Portfolio */}
        <div className="space-y-8 lg:col-span-2">
          <section>
            <h2 className="text-lg font-bold text-slate-900">Projects &amp; Collaboration History ({projects.length})</h2>
            {projects.length === 0 ? (
              <Card className="mt-3 text-sm text-slate-500">No projects showcased yet.</Card>
            ) : (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {projects.map((p) => (
                  <Card key={p.id} interactive as={Link} to={`/projects/${p.id}`} className="flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge status={p.status}>{labelFor(PROJECT_STATUSES, p.status)}</Badge>
                        <Badge variant="info">{p.responsibility || p.memberRole}</Badge>
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-slate-900">{p.name}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.description}</p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1">
                      {(p.technologies ?? []).slice(0, 4).map((t) => (
                        <span key={t} className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">{t}</span>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-lg font-bold text-slate-900">Published Ideas ({ideas.length})</h2>
            {ideas.length === 0 ? (
              <Card className="mt-3 text-sm text-slate-500">No published ideas yet.</Card>
            ) : (
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {ideas.map((idea) => (
                  <Card key={idea.id} interactive as={Link} to={`/ideas/${idea.id}`}>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="info">{labelFor(IDEA_CATEGORIES, idea.category)}</Badge>
                      <Badge variant="default">{labelFor(IDEA_STAGES, idea.currentStage)}</Badge>
                    </div>
                    <h3 className="mt-2.5 text-base font-bold text-slate-900">{idea.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-500">{idea.problemStatement}</p>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        targetUser={profile}
      />
    </div>
  );
}
