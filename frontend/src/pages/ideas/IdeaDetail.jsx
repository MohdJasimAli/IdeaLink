import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import useFetch from '../../hooks/useFetch.js';
import client from '../../api/client.js';
import { IDEA_CATEGORIES, IDEA_STAGES, labelFor } from '../../utils/constants.js';
import InterestButton from '../../components/InterestButton.jsx';
import ReactionBar from '../../components/ReactionBar.jsx';
import CommentsSection from '../../components/CommentsSection.jsx';
import InviteModal from '../../components/InviteModal.jsx';
import usePageSeo from '../../hooks/usePageSeo.js';

function Section({ title, children }) {
  return (
    <div>
      <h2 className="text-base font-bold text-slate-900">{title}</h2>
      <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{children}</div>
    </div>
  );
}

function Chips({ items }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {items.map((t) => (
        <span key={t} className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">{t}</span>
      ))}
    </div>
  );
}

export default function IdeaDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: idea, loading, error, refetch } = useFetch(`/ideas/${id}`);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [converting, setConverting] = useState(false);
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');

  usePageSeo({ title: idea?.title, description: idea?.problemStatement });

  if (loading) return <div className="container-page py-16"><LoadingState label="Loading idea…" /></div>;
  if (error || !idea) {
    return (
      <div className="container-page py-16">
        <EmptyState title="Idea not found" description={error || 'This idea may have been removed.'}>
          <Link to="/ideas" className={buttonStyles({ variant: 'secondary' })}>Back to Ideas</Link>
        </EmptyState>
      </div>
    );
  }

  const isOwner = idea.viewerIsOwner;
  const pendingRequests = (idea.joinRequests ?? []).filter((r) => r.status === 'PENDING');

  async function reviewRequest(requestId, action) {
    setBusyId(requestId);
    setActionErr('');
    setActionMsg('');
    try {
      const res = await client.post(`/requests/${requestId}/review`, { action });
      setActionMsg(res.data.message);
      refetch();
    } catch (err) {
      setActionErr(err.userMessage);
    } finally {
      setBusyId('');
    }
  }

  async function launchProject() {
    setConverting(true);
    setActionErr('');
    try {
      const res = await client.post(`/projects/from-idea/${idea.id}`, {});
      const project = res.data.data;
      navigate(`/projects/${project.id}`);
    } catch (err) {
      setActionErr(err.userMessage);
      setConverting(false);
    }
  }

  return (
    <div className="container-page max-w-5xl py-10">
      <button type="button" onClick={() => navigate(-1)} className="text-sm font-semibold text-blue-600 hover:underline">
        ← Back
      </button>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <Badge variant="info">{labelFor(IDEA_CATEGORIES, idea.category)}</Badge>
          <Badge variant="default">{labelFor(IDEA_STAGES, idea.currentStage)}</Badge>
          {idea.openToCollaboration !== false && <Badge variant="success" dot>Open to collaborate</Badge>}
          <Badge variant="default">{idea.viewCount} views</Badge>
        </div>
        <ReactionBar
          targetType="IDEA"
          targetId={idea.id}
          initialLikes={idea.likeCount ?? 0}
          initialLiked={idea.myLike}
          initialBookmarked={idea.myBookmark}
          commentCount={idea._count?.comments ?? 0}
          onCommentClick={() => document.getElementById('comments')?.scrollIntoView({ behavior: 'smooth' })}
        />
      </div>

      <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-4xl">{idea.title}</h1>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <Link to={`/u/${idea.submitter?.username || idea.submitter?.id}`} className="flex items-center gap-3 group">
          <Avatar name={idea.submitter?.name} src={idea.submitter?.avatarUrl} size="md" />
          <div>
            <p className="text-sm font-bold text-slate-900 group-hover:text-blue-600">{idea.submitter?.name}</p>
            <p className="text-xs text-slate-500">
              {[idea.submitter?.college, idea.submitter?.department, idea.submitter?.year].filter(Boolean).join(' · ') || 'Creator'}
              {' · '}
              <time dateTime={idea.createdAt}>{new Date(idea.createdAt).toLocaleDateString()}</time>
            </p>
          </div>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {idea.project && (
            <Link to={`/projects/${idea.project.id}`} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
              View Linked Project →
            </Link>
          )}
          {isOwner && (
            <>
              <Link to={`/ideas/edit/${idea.id}`} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                Edit Idea
              </Link>
              <Button size="sm" variant="outline" onClick={() => setInviteOpen(true)}>
                Invite Collaborator
              </Button>
              {!idea.project && (
                <Button size="sm" isLoading={converting} onClick={launchProject}>
                  Launch Project
                </Button>
              )}
            </>
          )}
          {!isOwner && <InterestButton idea={idea} onSent={refetch} />}
        </div>
      </div>

      {actionMsg && <Alert variant="success" className="mt-5">{actionMsg}</Alert>}
      {actionErr && <Alert variant="error" className="mt-5">{actionErr}</Alert>}

      {isOwner && idea.status === 'CHANGES_REQUESTED' && idea.reviewerNote && (
        <Alert variant="warning" className="mt-5">
          <strong>Note:</strong> {idea.reviewerNote}{' '}
          <Link to={`/ideas/edit/${idea.id}`} className="font-semibold underline">Edit idea →</Link>
        </Alert>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {(idea.images ?? []).length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {idea.images.map((url, idx) => (
                <img
                  key={idx}
                  src={url}
                  alt={`${idea.title} attachment ${idx + 1}`}
                  className="h-52 w-full rounded-2xl object-cover ring-1 ring-slate-200"
                />
              ))}
            </div>
          )}

          <Card><Section title="The Problem">{idea.problemStatement}</Section></Card>
          <Card><Section title="Proposed Solution">{idea.proposedSolution}</Section></Card>
          <Card><Section title="Expected Impact">{idea.expectedImpact}</Section></Card>

          {isOwner && pendingRequests.length > 0 && (
            <Card>
              <h2 className="text-base font-bold text-slate-900">
                Collaboration Requests ({pendingRequests.length})
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Approving a collaborator automatically starts a project workspace if one doesn&apos;t exist yet.
              </p>
              <ul className="mt-4 space-y-3">
                {pendingRequests.map((req) => (
                  <li key={req.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={req.applicant?.name} src={req.applicant?.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <Link to={`/u/${req.applicant?.username || req.applicant?.id}`} className="text-sm font-semibold text-slate-900 hover:text-blue-600">
                          {req.applicant?.name}
                        </Link>
                        <p className="text-xs text-slate-500">{req.message}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" isLoading={busyId === req.id} onClick={() => reviewRequest(req.id, 'APPROVE')}>
                        Approve
                      </Button>
                      <Button size="sm" variant="secondary" isLoading={busyId === req.id} onClick={() => reviewRequest(req.id, 'REJECT')}>
                        Decline
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <CommentsSection ideaId={idea.id} title="Feedback & Discussion" />
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Technologies</h3>
            {(idea.techStack ?? []).length ? <Chips items={idea.techStack} /> : <p className="mt-2 text-sm text-slate-500">Flexible / Open</p>}

            <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-500">Skills Required</h3>
            {(idea.requiredSkills ?? []).length ? <Chips items={idea.requiredSkills} /> : <p className="mt-2 text-sm text-slate-500">Open to all skills</p>}

            {(idea.tags ?? []).length > 0 && (
              <>
                <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-500">Tags</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {idea.tags.map((t) => (
                    <span key={t} className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">#{t}</span>
                  ))}
                </div>
              </>
            )}

            <h3 className="mt-5 text-xs font-bold uppercase tracking-wider text-slate-500">Support Needed</h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(idea.supportNeeded ?? []).map((s) => <Badge key={s} variant="info">{s}</Badge>)}
            </div>

            {idea.demoLink && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <a
                  href={idea.demoLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'w-full' })}
                >
                  View Reference / Demo ↗
                </a>
              </div>
            )}
          </Card>

          <Card tone="muted">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Team Status</h3>
            <p className="mt-2 text-sm text-slate-700">
              {idea.hasExistingTeam
                ? (idea.existingTeamMembers || 'Core team started — open to additional contributors.')
                : 'Solo creator — looking for collaborators to start building.'}
            </p>
          </Card>
        </aside>
      </div>

      <InviteModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        preselectedIdeaId={idea.id}
        onInvited={refetch}
      />
    </div>
  );
}
