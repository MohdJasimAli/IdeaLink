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
import { IDEA_CATEGORIES, IDEA_STAGES, labelFor } from '../../utils/constants.js';

export default function AdminIdeas() {
  const [filters, setFilters] = useState({ category: '', search: '' });
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const debouncedSearch = useDebouncedValue(filters.search);

  const { data, loading, error: fetchError, refetch } = useFetch('/admin/ideas', {
    category: filters.category || undefined,
    search: debouncedSearch || undefined,
    page,
    limit: 20,
  });

  const items = data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.limit ?? 20)));

  async function removeIdea(idea) {
    if (!window.confirm(`Delete idea "${idea.title}"?`)) return;
    setBusyId(idea.id);
    setError('');
    setMessage('');
    try {
      await client.delete(`/ideas/${idea.id}`);
      setMessage(`Deleted "${idea.title}".`);
      refetch();
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setBusyId('');
    }
  }

  return (
    <AdminPage title="Ideas" description="Browse all ideas shared across the platform and remove spam or policy violations if needed.">
      <Toolbar>
        <Input
          type="search"
          placeholder="Search title or problem…"
          value={filters.search}
          onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }}
          className="sm:max-w-xs"
          aria-label="Search ideas"
        />
        <Select
          value={filters.category}
          onChange={(e) => { setFilters({ ...filters, category: e.target.value }); setPage(1); }}
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {IDEA_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
      </Toolbar>

      {message && <Alert variant="success" className="mb-4">{message}</Alert>}
      {error && <Alert variant="error" className="mb-4">{error}</Alert>}
      {fetchError && <Alert variant="warning" className="mb-4">{fetchError}</Alert>}

      {loading ? (
        <LoadingState label="Loading ideas…" />
      ) : (
        <>
          <Table
            columns={['Idea', 'Creator', 'Category & Stage', 'Actions']}
            empty={items.length === 0 ? 'No ideas match these filters.' : null}
          >
            {items.map((idea) => (
              <tr key={idea.id} className="hover:bg-slate-50">
                <Th>
                  <Link to={`/ideas/${idea.id}`} className="font-semibold text-slate-800 hover:text-blue-600">
                    {idea.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {new Date(idea.createdAt).toLocaleDateString()} · {idea.viewCount} views
                  </p>
                </Th>
                <Th>
                  <p className="text-sm">{idea.submitter?.name}</p>
                  <p className="text-xs text-slate-500">{idea.submitter?.email}</p>
                </Th>
                <Th>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="info">{labelFor(IDEA_CATEGORIES, idea.category)}</Badge>
                    <Badge variant="default">{labelFor(IDEA_STAGES, idea.currentStage)}</Badge>
                  </div>
                </Th>
                <Th>
                  <div className="flex flex-wrap gap-1.5">
                    <Link to={`/ideas/${idea.id}`} className={buttonStyles({ variant: 'secondary', size: 'sm' })}>View</Link>
                    <Button size="sm" variant="danger" isLoading={busyId === idea.id} onClick={() => removeIdea(idea)}>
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
