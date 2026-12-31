'use client';

/**
 * Makes CMS settings readable from client components.
 *
 * Settings are fetched once on the server in the root layout. Client components
 * deep in the tree (the cart page, the checkout form) need the currency symbol
 * and shipping values too, and re-fetching them per component would be both
 * wasteful and a chance for two parts of one page to disagree.
 *
 * Passing the already-fetched object down through context keeps a single
 * source of truth with no extra request.
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { SiteSettings } from '@/lib/types';

const SettingsContext = createContext<SiteSettings>({});

export function SettingsProvider({
  settings, children,
}: {
  settings: SiteSettings;
  children: ReactNode;
}) {
  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

/** Returns `{}` rather than throwing, so a stray consumer degrades to defaults. */
export function useSettings(): SiteSettings {
  return useContext(SettingsContext);
}
