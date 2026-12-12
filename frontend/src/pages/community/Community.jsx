import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Input from '../../components/ui/Input.jsx';
import Select from '../../components/ui/Select.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import Button from '../../components/ui/Button.jsx';
import Field from '../../components/ui/Field.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import ReactionBar from '../../components/ReactionBar.jsx';
import CommentsSection from '../../components/CommentsSection.jsx';
import useFetch from '../../hooks/useFetch.js';
import useDebouncedValue from '../../hooks/useDebouncedValue.js';
import client from '../../api/client.js';
import { COMMUNITY_POST_TYPES, labelFor } from '../../utils/constants.js';
import { PlusIcon } from '../../components/ui/Icons.jsx';

const TYPE_VARIANTS = {
  DISCUSSION: 'info',
  UPDATE: 'success',
  QUESTION: 'warning',
  HACKATHON: 'dark',
};

const EMPTY_POST = { type: 'DISCUSSION', title: '', body: '', tagsText: '', imageUrl: '' };

export default function Community() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [expandedPost, setExpandedPost] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [postForm, setPostForm] = useState(EMPTY_POST);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');

  const debouncedSearch = useDebouncedValue(search);

  const { data, loading, error, refetch } = useFetch('/community/posts', {
    type: typeFilter || undefined,
    search: debouncedSearch || undefined,
    page,
    limit: 15,
  });
  const { data: announcementsData } = useFetch('/announcements', { limit: 3 });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / (data?.limit || 15)));
  const announcements = Array.isArray(announcementsData) ? announcementsData : [];

  function openNewPost() {
    if (!user) {
      navigate('/login', { state: { from: '/community' } });
      return;
    }
    setPostError('');
    setCreateOpen(true);
  }

  async function submitPost(e) {
    e.preventDefault();
    setPostError('');
    if (postForm.title.trim().length < 4) return setPostError('Title must be at least 4 characters.');
    if (postForm.body.trim().length < 10) return setPostError('Please share at least 10 characters.');

    setPosting(true);
    try {
      const tags = postForm.tagsText.split(',').map((t) => t.trim()).filter(Boolean);
      await client.post('/community/posts', {
        type: postForm.type,
        title: postForm.title.trim(),
        body: postForm.body.trim(),
        tags,
        imageUrl: postForm.imageUrl.trim() || null,
      });
      setPostForm(EMPTY_POST);
      setCreateOpen(false);
      refetch();
    } catch (err) {
      setPostError(err.userMessage);
    } finally {
      setPosting(false);
    }
  }

  async function deletePost(postId) {
    if (!window.confirm('Delete this community post?')) return;
    try {
      await client.delete(`/community/posts/${postId}`);
      refetch();
    } catch {
      // ignore
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Community"
        title="Discussions, progress updates & hackathon calls"
        description="Share build logs, ask technical questions, discuss new technologies, or recruit teammates for upcoming competitions."
      />

      <div className="container-page max-w-5xl py-8">
        {announcements.length > 0 && (
          <div className="mb-6 space-y-2.5">
            {announcements.map((ann) => (
              <Card key={ann.id} padded={false} className="bg-blue-50/60 p-4 ring-blue-200/80">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="info">{ann.isPinned ? 'Pinned Notice' : 'Announcement'}</Badge>
                    <p className="text-sm font-bold text-slate-900">{ann.title}</p>
                  </div>
                  <span className="text-xs text-slate-500">
                    {new Date(ann.publishedAt || ann.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">{ann.body}</p>
              </Card>
            ))}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { setTypeFilter(''); setPage(1); }}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                typeFilter === '' ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              All Posts
            </button>
            {COMMUNITY_POST_TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => { setTypeFilter(t.value); setPage(1); }}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  typeFilter === t.value ? 'bg-blue-600 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <Button size="sm" onClick={openNewPost}>
            <PlusIcon className="size-4" />
            <span>New Post</span>
          </Button>
        </div>

        <div className="mt-4">
          <Input
            type="search"
            placeholder="Search discussions, questions, hackathon calls…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            aria-label="Search community posts"
          />
        </div>

        {error && <Alert variant="warning" className="mt-5">{error}</Alert>}

        {loading ? (
          <LoadingState label="Loading community feed…" />
        ) : items.length === 0 ? (
          <EmptyState
            className="mt-6"
            title="No posts yet"
            description="Start a technical discussion, share a project update, or look for hackathon teammates."
            action={<Button size="sm" onClick={openNewPost}>Create the first post</Button>}
          />
        ) : (
          <div className="mt-6 space-y-5">
            {items.map((post) => {
              const isOpen = expandedPost === post.id;
              return (
                <Card key={post.id}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Link to={`/u/${post.author?.username || post.author?.id}`}>
                        <Avatar name={post.author?.name} src={post.author?.avatarUrl} size="md" />
                      </Link>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/u/${post.author?.username || post.author?.id}`}
                            className="text-sm font-bold text-slate-900 hover:text-blue-600"
                          >
                            {post.author?.name}
                          </Link>
                          <Badge variant={TYPE_VARIANTS[post.type] ?? 'default'}>
                            {labelFor(COMMUNITY_POST_TYPES, post.type)}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          {[post.author?.college, post.author?.department].filter(Boolean).join(' · ') || 'Community Member'}
                          {' · '}
                          <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleDateString()}</time>
                        </p>
                      </div>
                    </div>

                    {(user?.id === post.authorId || user?.role === 'ADMIN') && (
                      <button
                        type="button"
                        onClick={() => deletePost(post.id)}
                        className="text-xs font-medium text-rose-600 hover:underline"
                      >
                        Delete
                      </button>
                    )}
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-slate-900">{post.title}</h2>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-600">{post.body}</p>

                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt={post.title}
                      className="mt-4 max-h-80 w-full rounded-xl object-cover ring-1 ring-slate-200"
                      loading="lazy"
                    />
                  )}

                  {(post.tags ?? []).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {post.tags.map((t) => (
                        <span key={t} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <ReactionBar
                      targetType="POST"
                      targetId={post.id}
                      initialLikes={post.likeCount ?? 0}
                      initialLiked={post.myLike}
                      initialBookmarked={post.myBookmark}
                      commentCount={post._count?.comments ?? 0}
                      onCommentClick={() => setExpandedPost(isOpen ? null : post.id)}
                    />
                    <button
                      type="button"
                      onClick={() => setExpandedPost(isOpen ? null : post.id)}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      {isOpen ? 'Hide replies' : 'View & reply →'}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="mt-4 border-t border-slate-100 pt-4">
                      <CommentsSection postId={post.id} title="Replies" />
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Community pagination">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              ← Previous
            </Button>
            <span className="text-sm text-slate-500">Page {page} of {totalPages}</span>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next →
            </Button>
          </nav>
        )}
      </div>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Publish to Community"
        size="lg"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button size="sm" isLoading={posting} onClick={submitPost}>Publish post</Button>
          </>
        }
      >
        {postError && <Alert variant="error" className="mb-4">{postError}</Alert>}
        <form onSubmit={submitPost} className="space-y-4">
          <Field label="Post category" htmlFor="cp-type">
            <Select id="cp-type" value={postForm.type} onChange={(e) => setPostForm({ ...postForm, type: e.target.value })}>
              {COMMUNITY_POST_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </Field>
          <Field label="Title" htmlFor="cp-title" required>
            <Input
              id="cp-title"
              value={postForm.title}
              onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
              placeholder="e.g. Looking for a UI/UX designer for Smart Campus Hackathon"
            />
          </Field>
          <Field label="Details" htmlFor="cp-body" required>
            <Textarea
              id="cp-body"
              rows={5}
              value={postForm.body}
              onChange={(e) => setPostForm({ ...postForm, body: e.target.value })}
              placeholder="Share progress, ask a question, or describe the teammates you're looking for…"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tags (comma-separated)" htmlFor="cp-tags">
              <Input
                id="cp-tags"
                value={postForm.tagsText}
                onChange={(e) => setPostForm({ ...postForm, tagsText: e.target.value })}
                placeholder="react, hackathon, ml"
              />
            </Field>
            <Field label="Image URL (optional)" htmlFor="cp-img">
              <Input
                id="cp-img"
                type="url"
                value={postForm.imageUrl}
                onChange={(e) => setPostForm({ ...postForm, imageUrl: e.target.value })}
                placeholder="https://..."
              />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
