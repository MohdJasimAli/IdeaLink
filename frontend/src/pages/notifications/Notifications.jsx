import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import useFetch from '../../hooks/useFetch.js';
import client from '../../api/client.js';

export default function Notifications() {
  const navigate = useNavigate();
  const { data, loading, error, refetch } = useFetch('/notifications', { limit: 50 });
  const [busy, setBusy] = useState(false);

  const items = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  async function markAllRead() {
    setBusy(true);
    try {
      await client.post('/notifications/read-all');
      window.dispatchEvent(new CustomEvent('notifications:updated', { detail: { unreadCount: 0 } }));
      refetch();
    } finally {
      setBusy(false);
    }
  }

  async function openNotification(n) {
    if (!n.isRead) {
      try {
        await client.patch(`/notifications/${n.id}/read`);
        window.dispatchEvent(new CustomEvent('notifications:updated'));
      } catch {
        // continue navigation
      }
    }
    if (n.link) navigate(n.link);
    else refetch();
  }

  return (
    <div>
      <PageHeader
        eyebrow="Notifications"
        title="Activity & collaboration alerts"
        description="Stay updated on team invitations, join request approvals, comments, replies, and likes."
      />

      <div className="container-page max-w-4xl py-8">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}` : items.length > 0 ? `${items.length} notification${items.length === 1 ? '' : 's'}` : 'All caught up'}
          </p>
          {items.length > 0 && (
            <Button size="sm" variant="secondary" isLoading={busy} onClick={markAllRead}>
              Mark all as read
            </Button>
          )}
        </div>

        {error && <Alert variant="warning" className="mt-4">{error}</Alert>}

        {loading ? (
          <LoadingState label="Loading notifications…" />
        ) : items.length === 0 ? (
          <EmptyState
            className="mt-6"
            title="No notifications yet"
            description="When someone invites you, replies to your idea, or requests to join your team, you'll see it here."
          />
        ) : (
          <div className="mt-5 space-y-2.5">
            {items.map((n) => (
              <Card
                key={n.id}
                padded={false}
                className={`cursor-pointer p-4 transition hover:ring-blue-300 ${
                  n.isRead ? 'bg-white' : 'bg-blue-50/50 ring-blue-200'
                }`}
                onClick={() => openNotification(n)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar name={n.actor?.name || 'IdeaLink'} src={n.actor?.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{n.title}</p>
                      <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>
                      <p className="mt-1 text-xs text-slate-400">
                        <time dateTime={n.createdAt}>{new Date(n.createdAt).toLocaleString()}</time>
                      </p>
                    </div>
                  </div>
                  {!n.isRead && <span className="mt-1 size-2.5 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
