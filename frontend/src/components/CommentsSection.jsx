import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import useFetch from '../hooks/useFetch.js';
import client from '../api/client.js';
import Avatar from './ui/Avatar.jsx';
import Button from './ui/Button.jsx';
import Textarea from './ui/Textarea.jsx';
import Alert from './ui/Alert.jsx';

export default function CommentsSection({ ideaId, projectId, postId, title = 'Discussion' }) {
  const { user } = useAuth();
  const location = useLocation();
  const query = ideaId ? { ideaId } : projectId ? { projectId } : { postId };
  const { data: comments, loading, error, refetch } = useFetch('/comments', query);

  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [replyBody, setReplyBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState('');

  const items = comments ?? [];

  async function submitComment(e) {
    e.preventDefault();
    if (!body.trim()) return;
    setPosting(true);
    setPostError('');
    try {
      await client.post('/comments', {
        body: body.trim(),
        ...(ideaId ? { ideaId } : projectId ? { projectId } : { postId }),
      });
      setBody('');
      refetch();
    } catch (err) {
      setPostError(err.userMessage);
    } finally {
      setPosting(false);
    }
  }

  async function submitReply(parentId) {
    if (!replyBody.trim()) return;
    setPosting(true);
    setPostError('');
    try {
      await client.post('/comments', {
        body: replyBody.trim(),
        parentId,
        ...(ideaId ? { ideaId } : projectId ? { projectId } : { postId }),
      });
      setReplyBody('');
      setReplyTo(null);
      refetch();
    } catch (err) {
      setPostError(err.userMessage);
    } finally {
      setPosting(false);
    }
  }

  async function removeComment(commentId) {
    try {
      await client.delete(`/comments/${commentId}`);
      refetch();
    } catch (err) {
      setPostError(err.userMessage);
    }
  }

  return (
    <div id="comments">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-bold text-slate-900">{title} ({items.length})</h2>
      </div>

      {postError && <Alert variant="error" className="mt-3">{postError}</Alert>}

      {user ? (
        <form onSubmit={submitComment} className="mt-4 space-y-2.5">
          <Textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share feedback, ask a question, or offer to help…"
          />
          <div className="flex justify-end">
            <Button type="submit" size="sm" isLoading={posting} disabled={body.trim().length < 2}>
              Post comment
            </Button>
          </div>
        </form>
      ) : (
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600 ring-1 ring-inset ring-slate-200/80">
          <Link to="/login" state={{ from: location.pathname }} className="font-semibold text-blue-600 hover:underline">
            Sign in
          </Link>{' '}
          to join the discussion and leave feedback.
        </div>
      )}

      {loading ? (
        <p className="mt-5 text-sm text-slate-500">Loading comments…</p>
      ) : error ? (
        <Alert variant="warning" className="mt-4">{error}</Alert>
      ) : items.length === 0 ? (
        <p className="mt-5 text-sm text-slate-500">No comments yet. Start the conversation.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {items.map((c) => (
            <li key={c.id} className="rounded-xl bg-slate-50/70 p-4 ring-1 ring-inset ring-slate-200/70">
              <div className="flex items-start gap-3">
                <Avatar name={c.author?.name} src={c.author?.avatarUrl} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Link
                        to={`/u/${c.author?.username || c.author?.id}`}
                        className="font-semibold text-slate-900 hover:text-blue-600"
                      >
                        {c.author?.name}
                      </Link>
                      {c.author?.department && (
                        <span className="text-slate-500">{c.author.department}</span>
                      )}
                      <span className="text-slate-400">·</span>
                      <time className="text-slate-400" dateTime={c.createdAt}>
                        {new Date(c.createdAt).toLocaleDateString()}
                      </time>
                    </div>
                    <div className="flex items-center gap-2">
                      {user && (
                        <button
                          type="button"
                          onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}
                          className="text-xs font-medium text-blue-600 hover:underline"
                        >
                          Reply
                        </button>
                      )}
                      {(user?.id === c.authorId || user?.role === 'ADMIN') && (
                        <button
                          type="button"
                          onClick={() => removeComment(c.id)}
                          className="text-xs font-medium text-rose-600 hover:underline"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-sm text-slate-700">{c.body}</p>

                  {replyTo === c.id && (
                    <div className="mt-3 space-y-2">
                      <Textarea
                        rows={2}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        placeholder={`Reply to ${c.author?.name}…`}
                      />
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setReplyTo(null)}>Cancel</Button>
                        <Button size="sm" isLoading={posting} disabled={replyBody.trim().length < 2} onClick={() => submitReply(c.id)}>
                          Reply
                        </Button>
                      </div>
                    </div>
                  )}

                  {(c.replies ?? []).length > 0 && (
                    <ul className="mt-3 space-y-2.5 border-l-2 border-slate-200 pl-3.5">
                      {c.replies.map((r) => (
                        <li key={r.id} className="rounded-lg bg-white p-3 ring-1 ring-slate-200/70">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2">
                              <Link
                                to={`/u/${r.author?.username || r.author?.id}`}
                                className="font-semibold text-slate-900 hover:text-blue-600"
                              >
                                {r.author?.name}
                              </Link>
                              <time className="text-slate-400" dateTime={r.createdAt}>
                                {new Date(r.createdAt).toLocaleDateString()}
                              </time>
                            </div>
                            {(user?.id === r.authorId || user?.role === 'ADMIN') && (
                              <button
                                type="button"
                                onClick={() => removeComment(r.id)}
                                className="text-xs font-medium text-rose-600 hover:underline"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                          <p className="mt-1 whitespace-pre-line text-sm text-slate-700">{r.body}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
