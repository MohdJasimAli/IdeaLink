import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminPage, Toolbar, Table, Th, Pager } from '../../components/admin/ui.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import useFetch from '../../hooks/useFetch.js';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';
import client from '../../api/client.js';
import { PROJECT_STATUSES, IDEA_CATEGORIES, labelFor } from '../../utils/constants.js';

export default function AdminProjects() {
  const [filters, setFilters] = useState({ status: '', search: '' });
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const debouncedSearch = useDebouncedValue(filters.search);

  const { data, loading, error: fetchError, refetch } = useFetch('/admin/projects', {
    status: filters.status || undefined,
    search: debouncedSearch || undefined,
    page,
    limit: 20,
  });

  const items = data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.limit ?? 20)));

  async function toggleFeatured(project) {
    setBusyId(project.id);
    setError('');
    setMessage('');
    try {
      await client.patch(`/projects/${project.id}`, { isFeatured: !project.isFeatured });
      setMessage(project.isFeatured ? `Unfeatured "${project.name}".` : `Featured "${project.name}".`);
      refetch();
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setBusyId('');
    }
  }

  async function removeProject(project) {
    if (!window.confirm(`Delete project "${project.name}"? This cannot be undone.`)) return;
    setBusyId(project.id);
    setError('');
    setMessage('');
    try {
      await client.delete(`/projects/${project.id}`);
      setMessage(`Deleted "${project.name}".`);
      refetch();
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setBusyId('');
    }
  }

  return (
    <AdminPage
      title="Projects"
      description="View platform projects and moderate listings. Only project leads can update progress and milestones."
    >
      <Toolbar>
        <Input
          type="search"
          placeholder="Search projects…"
          value={filters.search}
          onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }}
          className="sm:max-w-xs"
          aria-label="Search projects"
        />
        <Select
          value={filters.status}
          onChange={(e) => { setFilters({ ...filters, status: e.target.value }); setPage(1); }}
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          {PROJECT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </Toolbar>

      {message && <Alert variant="success" className="mb-4">{message}</Alert>}
      {error && <Alert variant="error" className="mb-4">{error}</Alert>}
      {fetchError && <Alert variant="warning" className="mb-4">{fetchError}</Alert>}

      {loading ? (
        <LoadingState label="Loading projects…" />
      ) : (
        <>
          <Table
            columns={['Project', 'Lead', 'Team', 'Status & Progress', 'Actions']}
            empty={items.length === 0 ? 'No projects found.' : null}
          >
            {items.map((project) => (
              <tr key={project.id} className="hover:bg-slate-50">
                <Th>
                  <Link to={`/projects/${project.id}`} className="font-semibold text-slate-800 hover:text-blue-600">
                    {project.name}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {labelFor(IDEA_CATEGORIES, project.category)}
                    {project.sourceIdea ? ` · from “${project.sourceIdea.title}”` : ''}
                  </p>
                </Th>
                <Th>
                  <p className="text-sm">{project.lead?.name ?? 'No lead'}</p>
                  <p className="text-xs text-slate-500">{project.lead?.email}</p>
                </Th>
                <Th>
                  <p className="text-sm">{project._count?.members ?? 0} member(s)</p>
                  <p className="text-xs text-slate-500">
                    {project._count?.updates ?? 0} updates · {project._count?.joinRequests ?? 0} requests
                  </p>
                </Th>
                <Th>
                  <Badge status={project.status}>{labelFor(PROJECT_STATUSES, project.status)}</Badge>
                  <p className="mt-1 text-xs text-slate-500">{project.progress ?? 0}% complete</p>
                </Th>
                <Th>
                  <div className="flex flex-wrap gap-1.5">
                    <Link to={`/projects/${project.id}`} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>
                      View
                    </Link>
                    <Button size="sm" variant="ghost" isLoading={busyId === project.id} onClick={() => toggleFeatured(project)}>
                      {project.isFeatured ? 'Unfeature' : 'Feature'}
                    </Button>
                    <Button size="sm" variant="danger" isLoading={busyId === project.id} onClick={() => removeProject(project)}>
                      Delete
                    </Button>
                  </div>
                </Th>
              </tr>
            ))}
          </Table>
          <Pager page={page} totalPages={totalPages} onPage={setPage} />
        </>
      )}
    </AdminPage>
  );
}
