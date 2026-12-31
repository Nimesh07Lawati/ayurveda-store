'use client';

/**
 * Contact form.
 *
 * The original markup was a complete form with no submit handler — pressing
 * "Send Message" did nothing. This posts to the API and reports the outcome.
 *
 * It includes the honeypot field the backend checks: a `website` input hidden
 * from humans that bots tend to fill. Hidden with inline styles and
 * `aria-hidden` plus `tabIndex={-1}` rather than `display:none`, because some
 * bots skip undisplayed fields but not off-screen ones.
 */
import { useState } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import { apiFetch, ApiRequestError } from '@/lib/api';

const SUBJECTS = [
  'General enquiry',
  'Product question',
  'Order support',
  'Wholesale / bulk order',
  'Feedback',
];

const EMPTY = {
  firstName: '', lastName: '', email: '', phone: '',
  subject: SUBJECTS[0], message: '', website: '',
};

export function ContactForm() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');

  const set = (key: keyof typeof EMPTY) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => setForm((current) => ({ ...current, [key]: event.target.value }));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus('sending');
    setErrors({});
    setFormError(null);

    try {
      await apiFetch('/contact', {
        method: 'POST',
        body: {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || undefined,
          subject: form.subject,
          message: form.message.trim(),
          website: form.website,
        },
        cache: 'no-store',
      });
      setStatus('sent');
      setForm(EMPTY);
    } catch (caught) {
      setStatus('idle');
      if (caught instanceof ApiRequestError) {
        setErrors(caught.fieldErrors);
        if (Object.keys(caught.fieldErrors).length === 0) {
          setFormError(
            caught.status === 429
              ? 'You have sent several messages recently. Please try again in a little while.'
              : caught.message,
          );
        }
      } else {
        setFormError('Could not send your message. Please try again.');
      }
    }
  }

  if (status === 'sent') {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-lg dark:bg-stone-800">
        <div className="mx-auto mb-4 w-fit rounded-full bg-green-100 p-4 dark:bg-green-900/30">
          <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
        </div>
        <h2 className="text-xl font-bold text-stone-900 dark:text-stone-50">Message sent</h2>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          Thanks for reaching out. We reply within 24 hours.
        </p>
        <Button variant="secondary" className="mt-6" onClick={() => setStatus('idle')}>
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white p-8 shadow-lg dark:bg-stone-800">
      <h2 className="mb-2 text-2xl font-bold text-stone-900 dark:text-stone-50">Send us a message</h2>
      <p className="mb-6 text-sm text-stone-600 dark:text-stone-400">
        Tell us what you need and our practitioner will get back to you.
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Honeypot: invisible to people, tempting to bots. */}
        <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', opacity: 0 }}>
          <label htmlFor="website">Leave this field empty</label>
          <input
            id="website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={set('website')}
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="First name" htmlFor="firstName" error={errors.firstName} required>
            <Input id="firstName" value={form.firstName} onChange={set('firstName')}
                   error={Boolean(errors.firstName)} required autoComplete="given-name" placeholder="Asha" />
          </Field>
          <Field label="Last name" htmlFor="lastName" error={errors.lastName}>
            <Input id="lastName" value={form.lastName} onChange={set('lastName')}
                   autoComplete="family-name" placeholder="Rai" />
          </Field>
        </div>

        <Field label="Email" htmlFor="email" error={errors.email} required>
          <Input id="email" type="email" value={form.email} onChange={set('email')}
                 error={Boolean(errors.email)} required autoComplete="email" placeholder="asha@example.com" />
        </Field>

        <Field label="Phone" htmlFor="phone" error={errors.phone} hint="Optional">
          <Input id="phone" type="tel" value={form.phone} onChange={set('phone')}
                 error={Boolean(errors.phone)} autoComplete="tel" placeholder="+977 98XXXXXXXX" />
        </Field>

        <Field label="Subject" htmlFor="subject" error={errors.subject}>
          <Select id="subject" value={form.subject} onChange={set('subject')}>
            {SUBJECTS.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
          </Select>
        </Field>

        <Field label="Message" htmlFor="message" error={errors.message} required
               hint="At least 10 characters">
          <Textarea id="message" rows={5} value={form.message} onChange={set('message')}
                    error={Boolean(errors.message)} required minLength={10} maxLength={5000}
                    placeholder="How can we help you?" />
        </Field>

        {formError && (
          <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 dark:bg-red-900/20 dark:text-red-400">
            {formError}
          </p>
        )}

        <Button type="submit" size="lg" fullWidth disabled={status === 'sending'}>
          {status === 'sending' ? <Spinner /> : <Send className="h-4 w-4" />}
          {status === 'sending' ? 'Sending…' : 'Send message'}
        </Button>
      </form>
    </div>
  );
}
