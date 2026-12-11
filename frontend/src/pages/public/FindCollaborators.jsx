import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Input from '../../components/ui/Input.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Alert from '../../components/ui/Alert.jsx';
import InviteModal from '../../components/InviteModal.jsx';
import useFetch from '../../hooks/useFetch.js';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';

const INITIAL = { search: '', skill: '', college: '', openOnly: false, hackathonReady: false };

export default function FindCollaborators() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState(INITIAL);
  const [page, setPage] = useState(1);
  const [inviteUser, setInviteUser] = useState(null);

  const debouncedSearch = useDebouncedValue(filters.search);
  const debouncedSkill = useDebouncedValue(filters.skill);
  const debouncedCollege = useDebouncedValue(filters.college);

  const setFilter = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFilters((f) => ({ ...f, [key]: val }));
    setPage(1);
  };

  const { data, loading, error } = useFetch('/users/collaborators', {
    search: debouncedSearch || undefined,
    skill: debouncedSkill || undefined,
    college: debouncedCollege || undefined,
    openToCollaborate: filters.openOnly ? 'true' : undefined,
    hackathonReady: filters.hackathonReady ? 'true' : undefined,
    page,
    limit: 18,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (data?.limit || 18)));

  function handleInvite(collaborator) {
    if (!user) {
      navigate('/login', { state: { from: '/collaborators' } });
      return;
    }
    setInviteUser(collaborator);
  }

  return (
    <div>
      <PageHeader
        eyebrow="Find Collaborators"
        title="Connect with skilled builders &amp; creators"
        description="Search developers, designers, and innovators by technical stack, organization, and availability."
      />

      <section className="container-page py-8">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            type="search"
            placeholder="Search name, @username, bio…"
            value={filters.search}
            onChange={setFilter('search')}
            aria-label="Search collaborators"
          />
          <Input
            placeholder="Skill or interest (e.g. React, AI/ML)"
            value={filters.skill}
            onChange={setFilter('skill')}
            aria-label="Filter by skill"
          />
          <Input
            placeholder="Organization / College"
            value={filters.college}
            onChange={setFilter('college')}
            aria-label="Filter by organization or college"
          />
          <div className="flex flex-wrap items-center gap-4 px-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={filters.openOnly}
                onChange={setFilter('openOnly')}
                className="size-4 rounded accent-blue-600"
              />
              Open to projects
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
              <input
                type="checkbox"
                checked={filters.hackathonReady}
                onChange={setFilter('hackathonReady')}
                className="size-4 rounded accent-blue-600"
              />
              Hackathon ready
            </label>
          </div>
        </div>

        <p className="mt-4 text-sm text-slate-500">
          {loading ? 'Searching collaborators…' : `${total} collaborator${total === 1 ? '' : 's'} found`}
        </p>

        {error && <Alert variant="warning" className="mt-4">{error}</Alert>}

        {loading ? (
          <LoadingState label="Loading collaborators…" />
        ) : items.length === 0 ? (
          <EmptyState
            className="mt-6"
            title="No collaborators match those filters"
            description="Try clearing a skill or college filter."
            action={
              <Button variant="secondary" size="sm" onClick={() => { setFilters(INITIAL); setPage(1); }}>
                Reset filters
              </Button>
            }
          />
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((person) => (
              <Card key={person.id} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/u/${person.username || person.id}`} className="flex min-w-0 items-center gap-3 group">
                      <Avatar name={person.name} src={person.avatarUrl} size="lg" />
                      <div className="min-w-0">
                        <h2 className="truncate text-base font-bold text-slate-900 group-hover:text-blue-600">{person.name}</h2>
                        {person.username && <p className="truncate text-xs text-slate-400">@{person.username}</p>}
                        <p className="truncate text-xs text-slate-500">
                          {[person.department, person.year].filter(Boolean).join(' · ') || 'Creator'}
                        </p>
                      </div>
                    </Link>
                  </div>

                  {person.college && (
                    <p className="mt-2 truncate text-xs font-medium text-slate-500">{person.college}</p>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {person.openToCollaborate !== false && <Badge variant="success" dot>Available</Badge>}
                    {person.hackathonReady && <Badge variant="info">Hackathon Ready</Badge>}
                  </div>

                  {person.bio && (
                    <p className="mt-3 line-clamp-2 text-sm text-slate-600">{person.bio}</p>
                  )}

                  {(person.skills ?? []).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {person.skills.slice(0, 5).map((s) => (
                        <span key={s} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">{s}</span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <Link
                    to={`/u/${person.username || person.id}`}
                    className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                  >
                    View Profile
                  </Link>
                  {user?.id !== person.id && (
                    <Button size="sm" onClick={() => handleInvite(person)}>
                      Invite
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Collaborators pagination">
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

      <InviteModal
        open={Boolean(inviteUser)}
        onClose={() => setInviteUser(null)}
        targetUser={inviteUser}
      />
    </div>
  );
}
