import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import useFetch from '../../hooks/useFetch.js';
import client from '../../api/client.js';
import { IDEA_CATEGORIES, IDEA_STAGES, labelFor } from '../../utils/constants.js';

export default function MyIdeas() {
  const navigate = useNavigate();
  const { data: ideas, loading, error, refetch } = useFetch('/ideas/mine');
  const [busyId, setBusyId] = useState('');
  const [actionErr, setActionErr] = useState('');
  const items = ideas ?? [];

  async function launchProject(ideaId) {
    setBusyId(ideaId);
    setActionErr('');
    try {
      const res = await client.post(`/projects/from-idea/${ideaId}`, {});
      navigate(`/projects/${res.data.data.id}`);
    } catch (err) {
      setActionErr(err.userMessage);
      setBusyId('');
    }
  }

  async function deleteIdea(ideaId, title) {
    if (!window.confirm(`Delete "${title}"?`)) return;
    setBusyId(ideaId);
    setActionErr('');
    try {
      await client.delete(`/ideas/${ideaId}`);
      refetch();
    } catch (err) {
      setActionErr(err.userMessage);
    } finally {
      setBusyId('');
    }
  }

  return (
    <div className="container-page py-10">
      <PageHeader
        eyebrow="My Ideas"
        title="Ideas you've published"
        description="Edit your ideas, review incoming collaboration requests, or launch a full project workspace."
      />

      <div className="mt-6 flex justify-end gap-2">
        <Link to="/workspace" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>My Workspace</Link>
        <Link to="/ideas/submit" className={buttonStyles({ size: 'sm' })}>+ Publish new idea</Link>
      </div>

      {error && <Alert variant="warning" className="mt-6">{error}</Alert>}
      {actionErr && <Alert variant="error" className="mt-6">{actionErr}</Alert>}

      {loading ? (
        <LoadingState label="Loading your ideas…" />
      ) : error ? null : items.length === 0 ? (
        <EmptyState
          className="mt-8"
          title="No ideas published yet"
          description="Share a problem you want to solve and invite collaborators with complementary skills."
          action={<Link to="/ideas/submit" className={buttonStyles()}>Publish your first idea</Link>}
        />
      ) : (
        <div className="mt-6 grid gap-5">
          {items.map((idea) => (
            <Card key={idea.id}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="info">{labelFor(IDEA_CATEGORIES, idea.category)}</Badge>
                    <Badge variant="default">{labelFor(IDEA_STAGES, idea.currentStage)}</Badge>
                    {idea.project && <Badge variant="success">Project active</Badge>}
                  </div>
                  <h2 className="mt-2.5 text-lg font-bold text-slate-900">
                    <Link to={`/ideas/${idea.id}`} className="hover:text-blue-600">{idea.title}</Link>
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Published <time dateTime={idea.createdAt}>{new Date(idea.createdAt).toLocaleDateString()}</time>
                    {' · '}{idea.likeCount ?? 0} likes · {idea._count?.comments ?? 0} comments · {idea._count?.joinRequests ?? 0} requests
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link to={`/ideas/${idea.id}`} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>View</Link>
                  <Link to={`/ideas/edit/${idea.id}`} className={buttonStyles({ variant: 'outline', size: 'sm' })}>Edit</Link>
                  {idea.project ? (
                    <Link to={`/projects/${idea.project.id}`} className={buttonStyles({ size: 'sm' })}>Open Project →</Link>
                  ) : (
                    <Button size="sm" isLoading={busyId === idea.id} onClick={() => launchProject(idea.id)}>
                      Launch Project
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="text-rose-600" isLoading={busyId === idea.id} onClick={() => deleteIdea(idea.id, idea.title)}>
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
