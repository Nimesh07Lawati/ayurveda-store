'use client';

/**
 * FAQ accordion.
 *
 * Built on native `<details>`/`<summary>` rather than custom state: it is
 * keyboard accessible and expandable before JavaScript loads, and the browser
 * handles the open/close semantics correctly for screen readers.
 *
 * Questions are grouped by the category the admin assigned in the CMS.
 */
import { ChevronDown } from 'lucide-react';
import type { Faq } from '@/lib/types';

export function FaqAccordion({ faqs }: { faqs: Faq[] }) {
  if (faqs.length === 0) return null;

  // Preserve the API's ordering (category, then sort_order) while grouping.
  const grouped = faqs.reduce<Map<string, Faq[]>>((map, faq) => {
    const bucket = map.get(faq.category) ?? [];
    bucket.push(faq);
    map.set(faq.category, bucket);
    return map;
  }, new Map());

  return (
    <div className="space-y-8">
      {[...grouped.entries()].map(([category, items]) => (
        <div key={category}>
          {grouped.size > 1 && (
            <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-500">
              {category}
            </h3>
          )}
          <div className="space-y-3">
            {items.map((faq) => (
              <details
                key={faq.id}
                className="group rounded-2xl bg-white shadow-sm transition-shadow hover:shadow-md dark:bg-stone-800"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-medium text-stone-900 dark:text-stone-50">
                  {faq.question}
                  <ChevronDown className="h-5 w-5 shrink-0 text-amber-700 transition-transform group-open:rotate-180 dark:text-amber-500" />
                </summary>
                <div className="border-t border-stone-100 px-5 py-4 text-stone-600 dark:border-stone-700 dark:text-stone-400">
                  {faq.answer}
                </div>
              </details>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
