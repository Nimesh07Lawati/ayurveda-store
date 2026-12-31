/**
 * CMS icon resolution.
 *
 * Content blocks store an icon as a *string* ("Leaf", "Shield") because the
 * admin types it into a form. Turning that into a component needs an explicit
 * map rather than a dynamic lookup on the lucide namespace: a dynamic import
 * would pull the entire icon set into the bundle, and an arbitrary admin typo
 * would crash the render.
 *
 * Adding an icon here is a one-line change; an unrecognised name falls back to
 * the leaf, so a typo degrades to the brand mark instead of a blank space.
 */
import {
  Leaf, Shield, Truck, Heart, Star, Clock, Droplet, Droplets, Sparkles, Wind,
  Flame, Moon, Sun, Award, CheckCircle2, Package, Users, ThumbsUp, Gift,
  FlaskConical, Mountain, Recycle, HandHeart, BadgeCheck, Sprout,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  Leaf, Shield, Truck, Heart, Star, Clock, Droplet, Droplets, Sparkles, Wind,
  Flame, Moon, Sun, Award, CheckCircle2, Package, Users, ThumbsUp, Gift,
  FlaskConical, Mountain, Recycle, HandHeart, BadgeCheck, Sprout,
};

/** Resolve a CMS icon name to a component, falling back to the leaf. */
export function resolveIcon(name: string | null | undefined): LucideIcon {
  if (!name) return Leaf;
  return ICONS[name] ?? ICONS[name.charAt(0).toUpperCase() + name.slice(1)] ?? Leaf;
}

/** Names the CMS help text can suggest to an admin. */
export const availableIconNames = Object.keys(ICONS);
