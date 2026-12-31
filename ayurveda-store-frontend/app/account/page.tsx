'use client';

/**
 * Customer account.
 *
 * Order history, saved items and profile in one page — modest by design, since
 * the API exposes exactly these three things for a customer.
 *
 * Orders are fetched with the in-memory access token rather than a cookie,
 * which is why this is a client component: the token never leaves memory, so a
 * server component could not read it.
 */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Heart, LogOut, Package, Receipt, User as UserIcon } from 'lucide-react';
import { OrderDetails } from '@/components/cart/OrderDetails';
import { Badge } from '@/components/ui/Badge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Spinner';
import { useAuth } from '@/components/auth/AuthProvider';
import { useSettings } from '@/components/layout/SettingsProvider';
import { apiFetch, resolveImageUrl } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { Order, OrderStatus } from '@/lib/types';

type Tab = 'orders' | 'wishlist' | 'profile';

interface WishlistEntry {
  id: string;
  productId: string;
  slug: string;
  name: string;
  price: number;
  imageUrl: string | null;
  stockQuantity: number;
  trackInventory: boolean;
}

const STATUS_TONE: Record<OrderStatus, 'amber' | 'green' | 'red'> = {
  pending: 'amber', confirmed: 'amber', processing: 'amber', shipped: 'amber',
  delivered: 'green', cancelled: 'red', refunded: 'red',
};

export default function AccountPage() {
  const router = useRouter();
  const { user, accessToken, isLoading, logout } = useAuth();
  const currency = useSettings().currencySymbol ?? 'Rs.';

  const [tab, setTab] = useState<Tab>('orders');
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [wishlist, setWishlist] = useState<WishlistEntry[] | null>(null);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [fullOrders, setFullOrders] = useState<Record<string, Order>>({});

  // Send signed-out visitors to login, remembering where they wanted to go.
  useEffect(() => {
    if (!isLoading && !user) router.replace('/login?next=/account');
  }, [isLoading, user, router]);

  const authHeaders = useCallback(
    () => (accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined),
    [accessToken],
  );

  useEffect(() => {
    if (!accessToken) return;
    void apiFetch<Order[]>('/orders', { headers: authHeaders(), cache: 'no-store' })
      .then(setOrders)
      .catch(() => setOrders([]));
  }, [accessToken, authHeaders]);

  useEffect(() => {
    if (!accessToken || tab !== 'wishlist' || wishlist !== null) return;
    void apiFetch<WishlistEntry[]>('/users/wishlist', { headers: authHeaders(), cache: 'no-store' })
      .then(setWishlist)
      .catch(() => setWishlist([]));
  }, [accessToken, tab, wishlist, authHeaders]);

  /** Lazily load an order's items only when its row is expanded. */
  async function toggleOrder(orderId: string) {
    if (expandedOrder === orderId) {
      setExpandedOrder(null);
      return;
    }
    setExpandedOrder(orderId);

    if (!fullOrders[orderId] && accessToken) {
      try {
        const detail = await apiFetch<Order>(`/orders/${orderId}`, {
          headers: authHeaders(),
          cache: 'no-store',
        });
        setFullOrders((current) => ({ ...current, [orderId]: detail }));
      } catch {
        // Leave the row expanded but empty; the summary above still shows.
      }
    }
  }

  async function removeFromWishlist(productId: string) {
    setWishlist((current) => current?.filter((entry) => entry.productId !== productId) ?? null);
    try {
      await apiFetch(`/users/wishlist/${productId}`, {
        method: 'DELETE',
        headers: authHeaders(),
        cache: 'no-store',
      });
    } catch {
      // Put it back if the server rejected the removal.
      setWishlist(null);
    }
  }

  if (isLoading || !user) {
    return (
      <div className="container mx-auto max-w-5xl px-4 py-16">
        <Skeleton className="mb-6 h-10 w-56" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  const tabs: Array<{ id: Tab; label: string; Icon: typeof Receipt }> = [
    { id: 'orders', label: 'Orders', Icon: Receipt },
    { id: 'wishlist', label: 'Wishlist', Icon: Heart },
    { id: 'profile', label: 'Profile', Icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      <div className="container mx-auto max-w-5xl px-4 py-12">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-xl font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
              {user.firstName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-stone-900 dark:text-stone-50">
                {user.firstName} {user.lastName}
              </h1>
              <p className="text-sm text-stone-600 dark:text-stone-400">{user.email}</p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              await logout();
              router.push('/');
              router.refresh();
            }}
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </div>

        <div className="mb-6 flex gap-2 border-b border-stone-200 dark:border-stone-800">
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={cn(
                '-mb-px flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors',
                tab === id
                  ? 'border-amber-700 text-amber-700 dark:border-amber-500 dark:text-amber-500'
                  : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200',
              )}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {/* ── Orders ──────────────────────────────────────────────────── */}
        {tab === 'orders' && (
          orders === null ? (
            <div className="space-y-3">
              {[1, 2].map((key) => <Skeleton key={key} className="h-20 rounded-2xl" />)}
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={Package}
              title="No orders yet"
              description="When you place an order it will appear here with its progress."
              action={<ButtonLink href="/products">Start shopping</ButtonLink>}
            />
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div key={order.id} className="rounded-2xl bg-white shadow-sm dark:bg-stone-800">
                  <button
                    type="button"
                    onClick={() => toggleOrder(order.id)}
                    aria-expanded={expandedOrder === order.id}
                    className="flex w-full flex-wrap items-center justify-between gap-3 p-5 text-left"
                  >
                    <div>
                      <p className="font-mono font-semibold text-stone-900 dark:text-stone-50">
                        {order.orderNumber}
                      </p>
                      <p className="text-sm text-stone-500 dark:text-stone-400">
                        {formatDate(order.placedAt)}
                        {order.itemCount !== undefined && ` · ${order.itemCount} item${order.itemCount === 1 ? '' : 's'}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <Badge tone={STATUS_TONE[order.status]} className="capitalize">{order.status}</Badge>
                      <span className="font-bold text-amber-700 dark:text-amber-500">
                        {formatPrice(order.totalAmount, currency)}
                      </span>
                    </div>
                  </button>

                  {expandedOrder === order.id && (
                    <div className="border-t border-stone-100 p-5 dark:border-stone-700">
                      {fullOrders[order.id] ? (
                        <OrderDetails order={fullOrders[order.id]} currencySymbol={currency} />
                      ) : (
                        <Skeleton className="h-40 rounded-xl" />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        )}

        {/* ── Wishlist ────────────────────────────────────────────────── */}
        {tab === 'wishlist' && (
          wishlist === null ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {[1, 2].map((key) => <Skeleton key={key} className="h-28 rounded-2xl" />)}
            </div>
          ) : wishlist.length === 0 ? (
            <EmptyState
              icon={Heart}
              title="Nothing saved yet"
              description="Tap the heart on any product to keep it here for later."
              action={<ButtonLink href="/products">Browse products</ButtonLink>}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {wishlist.map((entry) => {
                const image = resolveImageUrl(entry.imageUrl);
                return (
                  <div
                    key={entry.id}
                    className="flex items-center gap-4 rounded-2xl bg-white p-4 shadow-sm dark:bg-stone-800"
                  >
                    <Link
                      href={`/products/${entry.slug}`}
                      className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-stone-100 dark:bg-stone-700"
                    >
                      {image ? (
                        <Image src={image} alt="" fill sizes="80px" className="object-cover" />
                      ) : (
                        <Package className="absolute inset-0 m-auto h-6 w-6 text-stone-400" />
                      )}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/products/${entry.slug}`}
                        className="truncate font-semibold text-stone-900 hover:text-amber-700 dark:text-stone-50"
                      >
                        {entry.name}
                      </Link>
                      <p className="mt-0.5 font-bold text-amber-700 dark:text-amber-500">
                        {formatPrice(entry.price, currency)}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeFromWishlist(entry.productId)}
                        className="mt-1 text-xs text-stone-500 hover:text-red-600 dark:text-stone-400"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}

        {/* ── Profile ─────────────────────────────────────────────────── */}
        {tab === 'profile' && (
          <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
            <h2 className="mb-4 text-lg font-semibold text-stone-900 dark:text-stone-50">
              Your details
            </h2>
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ['Name', `${user.firstName} ${user.lastName}`.trim()],
                ['Email', user.email],
                ['Phone', user.phone ?? 'Not provided'],
                ['Account type', user.role],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">
                    {label}
                  </dt>
                  <dd className="mt-0.5 text-stone-900 capitalize dark:text-stone-100">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-6 border-t border-stone-100 pt-4 text-sm text-stone-500 dark:border-stone-700 dark:text-stone-400">
              To change your details or password, please{' '}
              <Link href="/contact" className="font-medium text-amber-700 hover:underline dark:text-amber-500">
                contact us
              </Link>
              . Self-service profile editing is on the way.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
