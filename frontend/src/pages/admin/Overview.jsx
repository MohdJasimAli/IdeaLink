import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AdminPage, StatCard, Table, Th } from '../../components/admin/ui.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Button, { buttonStyles } from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Modal from '../../components/ui/Modal.jsx';
import useFetch from '../../hooks/useFetch.js';
import client from '../../api/client.js';

export default function Overview() {
  const { data: stats, loading, error, refetch } = useFetch('/admin/stats');

  const [resetOpen, setResetOpen] = useState(false);
  const [resetPhrase, setResetPhrase] = useState('');
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [actionMsg, setActionMsg] = useState('');

  if (loading) return <LoadingState label="Loading admin overview…" />;
  if (error) return <Alert variant="error">{error}</Alert>;

  async function toggleBan(user) {
    setBusyId(user.id);
    setActionMsg('');
    try {
      const res = await client.patch(`/admin/users/${user.id}`, { isActive: !user.isActive });
      setActionMsg(res.data.message);
      refetch();
    } catch (err) {
      setActionMsg(err.userMessage);
    } finally {
      setBusyId('');
    }
  }

  async function wipeBoards() {
    setResetting(true);
    setResetError('');
    try {
      await client.post('/admin/events/reset', {});
      window.location.reload();
    } catch (err) {
      setResetError(err.userMessage);
    } finally {
      setResetting(false);
    }
  }

  const s = stats ?? {};
  const users = s.users ?? {};
  const ideas = s.ideas ?? {};
  const projects = s.projects ?? {};
  const events = s.events ?? {};
  const recentUsers = s.recentUsers ?? [];

  return (
    <AdminPage title="Platform Overview" description="Manage users, monitor activity across IdeaLink, and moderate accounts.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total users" value={users.total ?? 0} hint={`${users.active ?? 0} active · ${users.admins ?? 0} admin(s)`} />
        <StatCard
          label="Banned users"
          value={users.banned ?? 0}
          tone={(users.banned ?? 0) > 0 ? 'amber' : 'default'}
          hint="Restricted from signing in"
        />
        <StatCard label="Published ideas" value={ideas.total ?? 0} hint="Open to everyone" />
        <StatCard label="Active projects" value={projects.active ?? 0} hint={`${projects.completed ?? 0} completed`} />
        <StatCard label="Community posts" value={s.postsTotal ?? 0} />
        <StatCard
          label="Events"
          value={events.total ?? 0}
          tone={(events.pending ?? 0) > 0 ? 'amber' : 'default'}
          hint={`${events.published ?? 0} published · ${events.pending ?? 0} pending approval`}
        />
        <StatCard label="Unread messages" value={s.messagesUnread ?? 0} hint="From the contact form" />
      </div>

      {(events.pending ?? 0) > 0 && (
        <Alert variant="info" className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {events.pending} user-submitted event{events.pending === 1 ? ' is' : 's are'} waiting for your approval.
            </span>
            <Link to="/admin/events" className="font-semibold text-blue-600 hover:underline">
              Review event requests →
            </Link>
          </div>
        </Alert>
      )}

      {actionMsg && <Alert variant="info" className="mt-6">{actionMsg}</Alert>}

      <div className="mt-8">
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-extrabold">Recent Users</h2>
          <Link to="/admin/users" className="text-sm font-semibold text-blue-600 hover:underline">Manage all users →</Link>
        </div>
        <Table
          columns={['User', 'Role', 'Status', 'Joined', 'Action']}
          empty={recentUsers.length === 0 ? 'No users registered yet.' : null}
        >
          {recentUsers.map((u) => (
            <tr key={u.id} className="hover:bg-slate-50">
              <Th>
                <p className="font-semibold text-slate-800">{u.name}</p>
                <p className="text-xs text-slate-500">{u.email}{u.username ? ` · @${u.username}` : ''}</p>
              </Th>
              <Th>
                <Badge variant={u.role === 'ADMIN' ? 'info' : 'default'}>
                  {u.role === 'ADMIN' ? 'Admin' : 'User'}
                </Badge>
              </Th>
              <Th>
                <Badge variant={u.isActive ? 'success' : 'danger'} dot>
                  {u.isActive ? 'Active' : 'Banned'}
                </Badge>
              </Th>
              <Th className="text-xs text-slate-500">{new Date(u.createdAt).toLocaleDateString()}</Th>
              <Th>
                {u.role !== 'ADMIN' && (
                  <Button
                    size="sm"
                    variant={u.isActive ? 'danger' : 'secondary'}
                    isLoading={busyId === u.id}
                    onClick={() => toggleBan(u)}
                  >
                    {u.isActive ? 'Ban' : 'Unban'}
                  </Button>
                )}
              </Th>
            </tr>
          ))}
        </Table>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/admin/users" className={buttonStyles({ size: 'sm' })}>Manage users</Link>
        <Link to="/admin/events" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>Manage events</Link>
        <Link to="/admin/announcements" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>Post announcement</Link>
        <Button variant="danger" size="sm" onClick={() => { setResetOpen(true); setResetPhrase(''); setResetError(''); }}>
          Reset demo data…
        </Button>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset demo data"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button variant="danger" size="sm" isLoading={resetting} disabled={resetPhrase.trim() !== 'RESET'} onClick={wipeBoards}>
              Wipe boards
            </Button>
          </>
        }
      >
        {resetError && <Alert variant="error" className="mb-4">{resetError}</Alert>}
        <p className="text-sm text-slate-600">
          This permanently deletes all ideas, projects, requests, community posts, events, announcements, and messages while keeping user accounts. Type <strong>RESET</strong> to confirm.
        </p>
        <input
          type="text"
          value={resetPhrase}
          onChange={(e) => setResetPhrase(e.target.value)}
          placeholder="Type RESET"
          aria-label="Type RESET to confirm"
          className="mt-4 block w-full rounded-xl border-0 bg-white px-4 py-2.5 text-sm text-slate-900 shadow-sm ring-1 ring-inset ring-slate-300"
        />
      </Modal>
    </AdminPage>
  );
}
