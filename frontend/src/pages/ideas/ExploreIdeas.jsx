import { useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { buttonStyles } from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import InterestButton from '../../components/InterestButton.jsx';
import ReactionBar from '../../components/ReactionBar.jsx';
import useFetch from '../../hooks/useFetch.js';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';
import { IDEA_CATEGORIES, IDEA_STAGES, labelFor } from '../../utils/constants.js';
import { PlusIcon } from '../../components/ui/Icons.jsx';

const initialFilters = { search: '', category: '', stage: '', tech: '', skill: '', openOnly: false, sort: 'newest' };

export default function ExploreIdeas() {
  const [filters, setFilters] = useState(initialFilters);
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(filters.search);
  const debouncedTech = useDebouncedValue(filters.tech);
  const debouncedSkill = useDebouncedValue(filters.skill);

  const setFilter = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFilters((f) => ({ ...f, [key]: val }));
    setPage(1);
  };

  const { data, loading, error, refetch } = useFetch('/ideas', {
    search: debouncedSearch || undefined,
    category: filters.category || undefined,
    currentStage: filters.stage || undefined,
    tech: debouncedTech || undefined,
    skill: debouncedSkill || undefined,
    openToCollaboration: filters.openOnly ? 'true' : undefined,
    sort: filters.sort,
    page,
    limit: 12,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (data?.limit || 12)));

  return (
    <div>
      <PageHeader
        eyebrow="Ideas Hub"
        title="Explore ideas"
        description="Discover concepts looking for feedback and co-builders, or publish your own problem and solution."
      />

      <section className="container-page py-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500" role="status" aria-live="polite" aria-busy={loading}>
            {loading ? 'Searching ideas…' : `${total} idea${total === 1 ? '' : 's'} found`}
          </p>
          <Link to="/ideas/submit" className={buttonStyles({ size: 'sm' })}>
            <PlusIcon className="size-4" />
            <span>Publish an Idea</span>
          </Link>
        </div>

        {/* Filters */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <Input
            type="search"
            placeholder="Search title, problem…"
            aria-label="Search ideas"
            value={filters.search}
            onChange={setFilter('search')}
            className="lg:col-span-2"
          />
          <Select aria-label="Filter by category" value={filters.category} onChange={setFilter('category')}>
            <option value="">All categories</option>
            {IDEA_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
          <Select aria-label="Filter by stage" value={filters.stage} onChange={setFilter('stage')}>
            <option value="">All stages</option>
            {IDEA_STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          <Input
            placeholder="Skill / tech (e.g. React)"
            aria-label="Filter by skill or technology"
            value={filters.skill}
            onChange={(e) => {
              setFilters((f) => ({ ...f, skill: e.target.value, tech: '' }));
              setPage(1);
            }}
          />
          <Select aria-label="Sort ideas" value={filters.sort} onChange={setFilter('sort')}>
            <option value="newest">Newest first</option>
            <option value="trending">Trending (most liked)</option>
            <option value="views">Most viewed</option>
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
          {(filters.search || filters.category || filters.stage || filters.skill || filters.openOnly) && (
            <button
              type="button"
              onClick={() => { setFilters(initialFilters); setPage(1); }}
              className="text-xs font-semibold text-blue-600 hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {error && <Alert variant="warning" className="mt-4">{error}</Alert>}

        {loading ? (
          <LoadingState label="Loading ideas…" />
        ) : !error && items.length === 0 ? (
          <EmptyState
            className="mt-6"
            title="No ideas match your filters"
            description="Try adjusting your filters or publish a new idea for the community."
            action={
              <div className="flex gap-3">
                <button
                  type="button"
                  className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                  onClick={() => { setFilters(initialFilters); setPage(1); }}
                >
                  Clear filters
                </button>
                <Link to="/ideas/submit" className={buttonStyles({ size: 'sm' })}>Publish an idea</Link>
              </div>
            }
          />
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((idea) => (
              <Card key={idea.id} className="flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="info">{labelFor(IDEA_CATEGORIES, idea.category)}</Badge>
                    <Badge variant="default">{labelFor(IDEA_STAGES, idea.currentStage)}</Badge>
                  </div>
                  {idea.openToCollaboration !== false ? (
                    <Badge variant="success" dot>Open</Badge>
                  ) : (
                    <Badge variant="default">Team full</Badge>
                  )}
                </div>

                <h2 className="mt-3 text-lg font-bold text-slate-900">
                  <Link to={`/ideas/${idea.id}`} className="hover:text-blue-600">{idea.title}</Link>
                </h2>
                <p className="mt-1.5 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600">
                  {idea.problemStatement}
                </p>

                {(idea.requiredSkills ?? []).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {idea.requiredSkills.slice(0, 4).map((s) => (
                      <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                        {s}
                      </span>
                    ))}
                    {idea.requiredSkills.length > 4 && (
                      <span className="text-xs text-slate-400">+{idea.requiredSkills.length - 4}</span>
                    )}
                  </div>
                )}

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <Link
                    to={`/u/${idea.submitter?.username || idea.submitter?.id}`}
                    className="flex min-w-0 items-center gap-2 text-xs text-slate-600 hover:text-blue-600"
                  >
                    <Avatar name={idea.submitter?.name} src={idea.submitter?.avatarUrl} size="xs" />
                    <span className="truncate font-medium">{idea.submitter?.name || 'Creator'}</span>
                  </Link>
                  <ReactionBar
                    targetType="IDEA"
                    targetId={idea.id}
                    initialLikes={idea.likeCount ?? 0}
                    initialLiked={idea.myLike}
                    initialBookmarked={idea.myBookmark}
                    commentCount={idea._count?.comments ?? 0}
                    compact
                  />
                </div>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <Link to={`/ideas/${idea.id}`} className="text-xs font-semibold text-blue-600 hover:underline">
                    View details →
                  </Link>
                  <InterestButton idea={idea} size="sm" onSent={refetch} />
                </div>
              </Card>
            ))}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Idea pagination">
            <button
              type="button"
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Previous
            </button>
            <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
            <button
              type="button"
              className={buttonStyles({ variant: 'secondary', size: 'sm' })}
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next →
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
