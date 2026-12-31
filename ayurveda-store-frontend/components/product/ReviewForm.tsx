'use client';

/**
 * Review submission.
 *
 * Open to guests, who must supply a name; signed-in visitors have theirs taken
 * from the account.
 *
 * The success message says the review is held for approval, because that is
 * what the backend does — telling someone their review is live when it is
 * queued for moderation would be a lie they would notice.
 */
import { useState } from 'react';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import { useAuth } from '@/components/auth/AuthProvider';
import { apiFetch, ApiRequestError } from '@/lib/api';
import { cn } from '@/lib/cn';

export function ReviewForm({ productSlug }: { productSlug: string }) {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrors({});
    setFormError(null);

    if (rating === 0) {
      setErrors({ rating: 'Please choose a star rating.' });
      return;
    }

    setStatus('sending');
    try {
      await apiFetch(`/products/${productSlug}/reviews`, {
        method: 'POST',
        body: {
          rating,
          title: title.trim() || undefined,
          body: body.trim(),
          authorName: user ? undefined : authorName.trim(),
        },
        cache: 'no-store',
      });
      setStatus('done');
    } catch (caught) {
      setStatus('idle');
      if (caught instanceof ApiRequestError) {
        setErrors(caught.fieldErrors);
        if (Object.keys(caught.fieldErrors).length === 0) setFormError(caught.message);
      } else {
        setFormError('Could not submit your review. Please try again.');
      }
    }
  }

  if (status === 'done') {
    return (
      <div className="rounded-2xl border border-green-200 bg-green-50 p-6 text-center dark:border-green-900/50 dark:bg-green-900/20">
        <p className="font-semibold text-green-800 dark:text-green-300">Thank you for your review</p>
        <p className="mt-1 text-sm text-green-700 dark:text-green-400">
          It will appear on this page once our team has approved it.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
      <h3 className="text-lg font-semibold text-stone-900 dark:text-stone-50">Write a review</h3>

      <div>
        <span className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300">
          Your rating<span className="ml-0.5 text-red-500">*</span>
        </span>
        <div className="flex items-center gap-1" onMouseLeave={() => setHovered(0)}>
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              onMouseEnter={() => setHovered(star)}
              aria-label={`${star} star${star === 1 ? '' : 's'}`}
              aria-pressed={rating === star}
              className="p-0.5"
            >
              <Star
                className={cn(
                  'h-7 w-7 transition-colors',
                  star <= (hovered || rating)
                    ? 'fill-amber-500 text-amber-500'
                    : 'text-stone-300 dark:text-stone-600',
                )}
              />
            </button>
          ))}
        </div>
        {errors.rating && (
          <p className="mt-1.5 text-sm font-medium text-red-600 dark:text-red-400">{errors.rating}</p>
        )}
      </div>

      {!user && (
        <Field label="Your name" htmlFor="review-author" error={errors.authorName} required>
          <Input
            id="review-author"
            value={authorName}
            onChange={(event) => setAuthorName(event.target.value)}
            error={Boolean(errors.authorName)}
            required
            maxLength={100}
          />
        </Field>
      )}

      <Field label="Title" htmlFor="review-title" error={errors.title} hint="Optional — a short summary.">
        <Input
          id="review-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          error={Boolean(errors.title)}
          maxLength={150}
        />
      </Field>

      <Field label="Your review" htmlFor="review-body" error={errors.body} required>
        <Textarea
          id="review-body"
          rows={4}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          error={Boolean(errors.body)}
          required
          minLength={10}
          maxLength={5000}
          placeholder="How did you find this product? What changed for you?"
        />
      </Field>

      {formError && (
        <p className="text-sm font-medium text-red-600 dark:text-red-400">{formError}</p>
      )}

      <Button type="submit" disabled={status === 'sending'}>
        {status === 'sending' && <Spinner />}
        Submit review
      </Button>
    </form>
  );
}
