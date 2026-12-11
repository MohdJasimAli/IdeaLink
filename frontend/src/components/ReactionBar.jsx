import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import client from '../api/client.js';
import { BookmarkIcon, CommentIcon, HeartIcon } from './ui/Icons.jsx';
import { cn } from '../lib/cn.js';

export default function ReactionBar({
  targetType,
  targetId,
  initialLikes = 0,
  initialLiked = false,
  initialBookmarked = false,
  commentCount,
  onCommentClick,
  compact = false,
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [liked, setLiked] = useState(Boolean(initialLiked));
  const [likes, setLikes] = useState(initialLikes ?? 0);
  const [bookmarked, setBookmarked] = useState(Boolean(initialBookmarked));
  const [busy, setBusy] = useState('');

  async function toggle(kind) {
    if (!user) {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    if (busy) return;
    setBusy(kind);
    try {
      const res = await client.post('/reactions/toggle', { targetType, targetId, kind });
      const { active, likeCount } = res.data.data;
      if (kind === 'LIKE') {
        setLiked(active);
        setLikes(likeCount);
      } else {
        setBookmarked(active);
      }
    } catch {
      // keep state unchanged on transient error
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => toggle('LIKE')}
        aria-pressed={liked}
        aria-label={liked ? 'Unlike' : 'Like'}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg font-medium transition',
          compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs',
          liked
            ? 'bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200'
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
        )}
      >
        <HeartIcon filled={liked} className="size-4" />
        <span>{likes}</span>
      </button>

      {commentCount !== undefined && (
        <button
          type="button"
          onClick={onCommentClick}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-lg font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-900',
            compact ? 'px-2 py-1 text-xs' : 'px-2.5 py-1.5 text-xs'
          )}
          aria-label={`${commentCount} comments`}
        >
          <CommentIcon className="size-4" />
          <span>{commentCount}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => toggle('BOOKMARK')}
        aria-pressed={bookmarked}
        aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark'}
        className={cn(
          'inline-flex items-center gap-1 rounded-lg font-medium transition',
          compact ? 'p-1.5 text-xs' : 'px-2 py-1.5 text-xs',
          bookmarked
            ? 'bg-blue-50 text-blue-600 ring-1 ring-inset ring-blue-200'
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
        )}
      >
        <BookmarkIcon filled={bookmarked} className="size-4" />
      </button>
    </div>
  );
}
