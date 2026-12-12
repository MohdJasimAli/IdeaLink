import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import CreateProjectModal from '../../components/CreateProjectModal.jsx';
import ReactionBar from '../../components/ReactionBar.jsx';
import InterestButton from '../../components/InterestButton.jsx';
import useFetch from '../../hooks/useFetch.js';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';
import { IDEA_CATEGORIES, PROJECT_STATUSES, labelFor } from '../../utils/constants.js';
import { safeHref } from '../../utils/url.js';
import { PlusIcon } from '../../components/ui/Icons.jsx';

const INITIAL = { search: '', category: '', status: '', skill: '', openOnly: false, sort: 'newest' };

export default function Projects() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState(INITIAL);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);

  const debouncedSearch = useDebouncedValue(filters.search);
  const debouncedSkill = useDebouncedValue(filters.skill);

  const setFilter = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFilters((f) => ({ ...f, [key]: val }));
    setPage(1);
  };

  const { data, loading, error, refetch } = useFetch('/projects', {
    search: debouncedSearch || undefined,
    category: filters.category || undefined,
    status: filters.status || undefined,
    skill: debouncedSkill || undefined,
    openToCollaboration: filters.openOnly ? 'true' : undefined,
    sort: filters.sort,
    page,
    limit: 12,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (data?.limit || 12)));

  function handleNewProjectClick() {
    if (!user) {
      navigate('/login', { state: { from: '/projects' } });
      return;
    }
    setCreateOpen(true);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Projects Hub"
        title="Explore projects"
        description="Browse ongoing and completed builds, inspect tech stacks and live demos, and request to join open teams."
      />

      <section className="container-page py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500" role="status" aria-live="polite" aria-busy={loading}>
            {loading ? 'Loading projects…' : `${total} project${total === 1 ? '' : 's'} found`}
          </p>
          <Button size="sm" onClick={handleNewProjectClick}>
            <PlusIcon className="size-4" />
            <span>Publish Project</span>
          </Button>
        </div>

        {/* Filters */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            type="search"
            placeholder="Search projects, hackathons…"
            value={filters.search}
            onChange={setFilter('search')}
            aria-label="Search projects"
            className="lg:col-span-2"
          />
          <Select value={filters.category} onChange={setFilter('category')} aria-label="Filter by category">
            <option value="">All categories</option>
            {IDEA_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
          <Select value={filters.status} onChange={setFilter('status')} aria-label="Filter by status">
            <option value="">All statuses</option>
            {PROJECT_STATUSES.filter((s) => s.value !== 'IDEA_SUBMITTED' && s.value !== 'UNDER_REVIEW').map((s) => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </Select>
          <Input
            placeholder="Skill needed (e.g. UI/UX)"
            value={filters.skill}
            onChange={setFilter('skill')}
            aria-label="Filter by required skill"
          />
          <Select value={filters.sort} onChange={setFilter('sort')} aria-label="Sort projects">
            <option value="newest">Newest first</option>
            <option value="trending">Most liked</option>
          </Select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={filters.openOnly}
              onChange={setFilter('openOnly')}
              className="size-4 rounded accent-blue-600"
            />
            Open to collaboration only
          </label>
          {(filters.search || filters.category || filters.status || filters.skill || filters.openOnly) && (
            <button
              type="button"
              onClick={() => { setFilters(INITIAL); setPage(1); }}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {error && <Alert variant="warning" className="mt-6">{error}</Alert>}

        {loading ? (
          <LoadingState label="Loading projects…" />
        ) : error ? null : items.length === 0 ? (
          <EmptyState
            className="mt-8"
            title="No projects match your filters"
            description="Adjust your filters or publish a new project to start recruiting collaborators."
            action={<Button size="sm" onClick={handleNewProjectClick}>Publish a project</Button>}
          />
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <Card key={p.id} padded={false} className="flex flex-col overflow-hidden">
                {p.coverImage && (
                  <Link to={`/projects/${p.id}`} className="block h-40 overflow-hidden bg-slate-100">
                    <img src={p.coverImage} alt={p.name} className="size-full object-cover transition duration-300 hover:scale-105" loading="lazy" />
                  </Link>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge status={p.status}>{labelFor(PROJECT_STATUSES, p.status)}</Badge>
                      <Badge variant="info">{labelFor(IDEA_CATEGORIES, p.category)}</Badge>
                    </div>
                    {p.openToCollaboration !== false && !p.viewerIsMember && (
                      <Badge variant="success" dot>Open</Badge>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-slate-900">
                    <Link to={`/projects/${p.id}`} className="hover:text-blue-600">{p.name}</Link>
                  </h2>
                  <p className="mt-1.5 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600">{p.description}</p>

                  {p.hackathonTag && (
                    <p className="mt-2 text-xs font-semibold text-blue-600">Hackathon: {p.hackathonTag}</p>
                  )}

                  {(p.technologies ?? []).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {p.technologies.slice(0, 4).map((t) => (
                        <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{t}</span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-slate-500">
                      <span>{p._count?.members ?? 1} member(s)</span>
                      <span>{p.progress ?? 0}%</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className="h-1.5 rounded-full bg-blue-600" style={{ width: `${p.progress ?? 0}%` }} />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    {p.lead ? (
                      <Link to={`/u/${p.lead.username || p.lead.id}`} className="flex min-w-0 items-center gap-2 text-xs text-slate-600 hover:text-blue-600">
                        <Avatar name={p.lead.name} src={p.lead.avatarUrl} size="xs" />
                        <span className="truncate font-medium">{p.lead.name}</span>
                      </Link>
                    ) : (
                      <span className="text-xs text-slate-400">Open team</span>
                    )}
                    <ReactionBar
                      targetType="PROJECT"
                      targetId={p.id}
                      initialLikes={p.likeCount ?? 0}
                      initialLiked={p.myLike}
                      initialBookmarked={p.myBookmark}
                      commentCount={p._count?.comments ?? 0}
                      compact
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <Link to={`/projects/${p.id}`} className="text-xs font-semibold text-blue-600 hover:underline">
                        View project →
                      </Link>
                      {p.githubUrl && (
                        <a
                          href={safeHref(p.githubUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-slate-600 hover:text-blue-600 hover:underline"
                        >
                          GitHub ↗
                        </a>
                      )}
                      {p.demoUrl && (
                        <a
                          href={safeHref(p.demoUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-slate-600 hover:text-blue-600 hover:underline"
                        >
                          Demo ↗
                        </a>
                      )}
                    </div>
                    {p.viewerIsMember ? (
                      <Badge variant="success" dot>On team</Badge>
                    ) : (
                      <InterestButton idea={p} type="project" size="sm" onSent={refetch} />
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {!loading && !error && totalPages > 1 && (
          <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Project pagination">
            <button
              type="button"
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              disabled={page <= 1}
              onClick={() => setPage((v) => Math.max(1, v - 1))}
            >
              ← Previous
            </button>
            <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
            <button
              type="button"
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              disabled={page >= totalPages}
              onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
            >
              Next →
            </button>
          </nav>
        )}
      </section>

      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(created) => {
          refetch();
          if (created?.id) navigate(`/projects/${created.id}`);
        }}
      />
    </div>
  );
}
