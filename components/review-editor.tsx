'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Star, Trash2 } from 'lucide-react';

import { api } from '@/utils/trpc/api';

type ReviewEditorProps = {
  movieId: number;
  existing: {
    rating: number;
    content: string;
  } | null;
};

export function ReviewEditor({
  movieId,
  existing,
}: ReviewEditorProps) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [content, setContent] = useState(existing?.content ?? '');
  const [notice, setNotice] = useState('');

  const utils = api.useUtils();

  const save = api.community.saveReview.useMutation({
    onSuccess: async () => {
      setNotice(
        'Your review is saved. This film is now in your watched list.',
      );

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

  const isPending = save.isPending || remove.isPending;

  const canSubmit =
    rating > 0 &&
    content.trim().length >= 10 &&
    !isPending;

  function handleRatingChange(value: number) {
    setRating(value);
    setNotice('');
  }

  function handleContentChange(value: string) {
    setContent(value);
    setNotice('');
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canSubmit) return;

    setNotice('');

    save.mutate({
      movieId,
      rating,
      content: content.trim(),
    });
  }

  function handleDelete() {
    const confirmed = window.confirm('Delete your review?');

    if (!confirmed) return;

    setNotice('');
    remove.mutate({ movieId });
  }

  const mutationError = save.error ?? remove.error;

  return (
    <form className="review-form" onSubmit={handleSubmit}>
      <label>Your rating</label>

      <div
        className="star-picker"
        role="group"
        aria-label="Rate the film"
      >
        {[1, 2, 3, 4, 5].map((value) => {
          const selected = value <= rating;

          return (
            <button
              key={value}
              type="button"
              aria-label={`${value} stars`}
              aria-pressed={rating === value}
              disabled={isPending}
              onClick={() => handleRatingChange(value)}
            >
              <Star
                size={26}
                fill={selected ? 'currentColor' : 'none'}
              />
            </button>
          );
        })}
      </div>

      <label htmlFor="review-content">Your review</label>

      <textarea
        id="review-content"
        placeholder="What stayed with you?"
        minLength={10}
        maxLength={3000}
        required
        value={content}
        onChange={(event) =>
          handleContentChange(event.target.value)
        }
        rows={7}
        disabled={isPending}
      />

      <small className="muted">
        {content.length}/3000 · at least 10 characters
      </small>

      <button
        type="submit"
        className="button primary"
        disabled={!canSubmit}
      >
        {save.isPending
          ? 'Saving...'
          : existing
            ? 'Update review'
            : 'Publish review'}
      </button>

      {existing && (
        <button
          type="button"
          className="text-button danger"
          disabled={isPending}
          onClick={handleDelete}
        >
          <Trash2 size={14} />
          Delete review
        </button>
      )}

      {mutationError && (
        <p className="field-error" role="alert">
          {mutationError.message}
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
