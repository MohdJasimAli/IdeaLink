import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminPage, Toolbar, Table, Th, Pager } from '../../components/admin/ui.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import useFetch from '../../hooks/useFetch.js';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';
import client from '../../api/client.js';

export default function AdminStudents() {
  const [filters, setFilters] = useState({ search: '', isActive: '', role: '' });
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const debouncedSearch = useDebouncedValue(filters.search);

  const { data, loading, error: fetchError, refetch } = useFetch('/admin/users', {
    search: debouncedSearch || undefined,
    isActive: filters.isActive || undefined,
    role: filters.role || undefined,
    page,
    limit: 20,
  });

  const items = data?.items ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.limit ?? 20)));

  async function update(userId, patch) {
    setBusyId(userId);
    setError('');
    setMessage('');
    try {
      const res = await client.patch(`/admin/users/${userId}`, patch);
      setMessage(res.data.message);
      refetch();
    } catch (err) {
      setError(err.userMessage);
    } finally {
      setBusyId('');
    }
  }

  return (
    <AdminPage title="Users" description="Manage all platform accounts, assign roles, and ban or unban users.">
      <Toolbar>
        <Input
          type="search"
          placeholder="Search name, @username, email…"
          value={filters.search}
          onChange={(e) => { setFilters({ ...filters, search: e.target.value }); setPage(1); }}
          className="sm:max-w-xs"
          aria-label="Search users"
        />
        <Select value={filters.role} onChange={(e) => { setFilters({ ...filters, role: e.target.value }); setPage(1); }} aria-label="Filter by role">
          <option value="">All roles</option>
          <option value="STUDENT">Users</option>
          <option value="ADMIN">Admins</option>
        </Select>
        <Select
          value={filters.isActive}
          onChange={(e) => { setFilters({ ...filters, isActive: e.target.value }); setPage(1); }}
          aria-label="Filter by account status"
        >
          <option value="">All accounts</option>
          <option value="true">Active</option>
          <option value="false">Banned</option>
        </Select>
      </Toolbar>

      {message && <Alert variant="success" className="mb-4">{message}</Alert>}
      {error && <Alert variant="error" className="mb-4">{error}</Alert>}
      {fetchError && <Alert variant="warning" className="mb-4">{fetchError}</Alert>}

      {loading ? (
        <LoadingState label="Loading users…" />
      ) : (
        <>
          <Table
            columns={['User', 'Skills', 'Activity', 'Role', 'Status', 'Ban / Unban']}
            empty={items.length === 0 ? 'No users match these filters.' : null}
          >
            {items.map((user) => (
              <tr key={user.id} className={user.isActive ? 'hover:bg-slate-50' : 'bg-rose-50/40 hover:bg-rose-50/70'}>
                <Th>
                  <Link to={`/u/${user.username || user.id}`} className="font-semibold text-slate-900 hover:text-blue-600">
                    {user.name}
                  </Link>
                  <p className="text-xs text-slate-500">{user.email}{user.username ? ` · @${user.username}` : ''}</p>
                  {(user.college || user.department) && (
                    <p className="text-xs text-slate-400">
                      {[user.college, user.department, user.year].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </Th>
                <Th>
                  <div className="flex max-w-[180px] flex-wrap gap-1">
                    {(user.skills ?? []).slice(0, 5).map((s) => (
                      <span key={s} className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">{s}</span>
                    ))}
                    {(user.skills ?? []).length === 0 && <span className="text-xs text-slate-300">—</span>}
                  </div>
                </Th>
                <Th className="text-xs text-slate-600">
                  <p>{user._count?.ideas ?? 0} ideas</p>
                  <p>{(user._count?.memberships ?? 0) + (user._count?.ledProjects ?? 0)} projects</p>
                  <p>{user._count?.communityPosts ?? 0} posts</p>
                </Th>
                <Th>
                  <Select
                    value={user.role}
                    aria-label={`Role for ${user.name}`}
                    disabled={busyId === user.id}
                    onChange={(e) => update(user.id, { role: e.target.value })}
                  >
                    <option value="STUDENT">User</option>
                    <option value="ADMIN">Admin</option>
                  </Select>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Joined {new Date(user.createdAt).toLocaleDateString()}
                  </p>
                </Th>
                <Th>
                  <Badge variant={user.isActive ? 'success' : 'danger'} dot>
                    {user.isActive ? 'Active' : 'Banned'}
                  </Badge>
                </Th>
                <Th>
                  <Button
                    size="sm"
                    variant={user.isActive ? 'danger' : 'secondary'}
                    isLoading={busyId === user.id}
                    onClick={() => {
                      const action = user.isActive ? 'Ban' : 'Unban';
                      if (!window.confirm(`${action} ${user.name}?`)) return;
                      update(user.id, { isActive: !user.isActive });
                    }}
                  >
                    {user.isActive ? 'Ban user' : 'Unban'}
                  </Button>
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
