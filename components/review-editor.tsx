'use client';
import { useState } from 'react';
import { Star, Trash2 } from 'lucide-react';
import { api } from '@/utils/trpc/api';
export function ReviewEditor({
  movieId,
  existing,
}: {
  movieId: number;
  existing: { rating: number; content: string } | null;
}) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [content, setContent] = useState(existing?.content ?? '');
  const [notice, setNotice] = useState('');
  const utils = api.useUtils();
  const save = api.community.saveReview.useMutation({
    onSuccess: async () => {
      setNotice('Your review is saved. This film is now in your watched list.');
      await utils.invalidate();
    },
  });
  const remove = api.community.deleteReview.useMutation({
    onSuccess: async () => {
      setContent('');
      setRating(0);
      setNotice('Review deleted.');
      await utils.invalidate();
    },
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setNotice('');
        save.mutate({ movieId, rating, content });
      }}
      className="review-form"
    >
      <label>Your rating</label>
      <div className="star-picker" role="group" aria-label="Rate the film">
        {[1, 2, 3, 4, 5].map((value) => (
          <button
            type="button"
            key={value}
            aria-label={`${value} stars`}
            aria-pressed={rating === value}
            onClick={() => setRating(value)}
          >
            <Star size={26} fill={value <= rating ? 'currentColor' : 'none'} />
          </button>
        ))}
      </div>
      <label htmlFor="review-content">Your review</label>
      <textarea
        id="review-content"
        placeholder="What stayed with you?"
        minLength={10}
        maxLength={3000}
        required
        value={content}
        onChange={(e) => setContent(e.target.value)}
        rows={7}
      />
      <small className="muted">{content.length}/3000 · at least 10 characters</small>
      <button
        className="button primary"
        disabled={!rating || content.trim().length < 10 || save.isPending || remove.isPending}
      >
        {save.isPending ? 'Saving...' : existing ? 'Update review' : 'Publish review'}
      </button>
      {existing && (
        <button
          type="button"
          className="text-button danger"
          disabled={save.isPending || remove.isPending}
          onClick={() => {
            if (window.confirm('Delete your review?')) remove.mutate({ movieId });
          }}
        >
          <Trash2 size={14} />
          Delete review
        </button>
      )}
      {(save.error || remove.error) && (
        <p className="field-error" role="alert">
          {save.error?.message ?? remove.error?.message}
        </p>
      )}
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
    </form>
  );
}
