/**
 * Read-only order view, shared by the confirmation page, the tracking page and
 * the account order list.
 *
 * Renders from the order's own snapshot columns (`productName`, `unitPrice`),
 * never from a live product lookup — that is the whole reason the backend
 * copies those fields at checkout, and it means a past order still displays
 * correctly after a product is renamed or removed.
 */
import Image from 'next/image';
import Link from 'next/link';
import { Package, Truck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { resolveImageUrl } from '@/lib/api';
import { formatDate, formatPrice } from '@/lib/format';
import type { Order, OrderStatus } from '@/lib/types';

/** Status → badge tone. Terminal failures read red, success green. */
const STATUS_TONE: Record<OrderStatus, 'amber' | 'green' | 'red' | 'neutral'> = {
  pending: 'amber', confirmed: 'amber', processing: 'amber', shipped: 'amber',
  delivered: 'green', cancelled: 'red', refunded: 'red',
};

const STATUS_COPY: Record<OrderStatus, string> = {
  pending: 'We have received your order and will confirm it shortly.',
  confirmed: 'Your order is confirmed and being prepared.',
  processing: 'Your order is being packed.',
  shipped: 'Your order is on its way.',
  delivered: 'Delivered. We hope you enjoy it.',
  cancelled: 'This order was cancelled.',
  refunded: 'This order was refunded.',
};

export function OrderDetails({
  order, currencySymbol,
}: {
  order: Order;
  currencySymbol: string;
}) {
  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-stone-500 dark:text-stone-400">Order number</p>
            <p className="font-mono text-lg font-bold text-stone-900 dark:text-stone-50">
              {order.orderNumber}
            </p>
            <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
              Placed {formatDate(order.placedAt)}
            </p>
          </div>
          <div className="text-right">
            <Badge tone={STATUS_TONE[order.status]} className="capitalize">{order.status}</Badge>
            <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
              Payment: <span className="capitalize">{order.paymentStatus}</span>
            </p>
          </div>
        </div>

        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
          {STATUS_COPY[order.status]}
        </p>

        {order.trackingNumber && (
          <p className="mt-3 flex items-center gap-2 text-sm text-stone-600 dark:text-stone-400">
            <Truck className="h-4 w-4 text-amber-700 dark:text-amber-500" />
            Tracking number: <code className="font-mono font-semibold">{order.trackingNumber}</code>
          </p>
        )}
      </div>

      <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
        <h2 className="mb-4 text-lg font-semibold text-stone-900 dark:text-stone-50">Items</h2>
        <ul className="divide-y divide-stone-100 dark:divide-stone-700">
          {order.items.map((item) => {
            const image = resolveImageUrl(item.productImage);
            return (
              <li key={item.id} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-stone-100 dark:bg-stone-700">
                  {image ? (
                    <Image src={image} alt="" fill sizes="56px" className="object-cover" />
                  ) : (
                    <Package className="absolute inset-0 m-auto h-5 w-5 text-stone-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {/* Links to the slug captured at purchase time; it may 404 if
                      the product was later removed, which is acceptable — the
                      order text above is the record. */}
                  <Link
                    href={`/products/${item.productSlug}`}
                    className="font-medium text-stone-900 hover:text-amber-700 dark:text-stone-100 dark:hover:text-amber-500"
                  >
                    {item.productName}
                  </Link>
                  <p className="text-sm text-stone-500 dark:text-stone-400">
                    {formatPrice(item.unitPrice, currencySymbol)} × {item.quantity}
                  </p>
                </div>
                <p className="font-semibold text-stone-900 dark:text-stone-100">
                  {formatPrice(item.lineTotal, currencySymbol)}
                </p>
              </li>
            );
          })}
        </ul>

        <dl className="mt-5 space-y-2 border-t border-stone-200 pt-4 text-sm dark:border-stone-700">
          <div className="flex justify-between">
            <dt className="text-stone-600 dark:text-stone-400">Subtotal</dt>
            <dd className="text-stone-900 dark:text-stone-100">
              {formatPrice(order.subtotal, currencySymbol)}
            </dd>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-green-700 dark:text-green-400">
              <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ''}</dt>
              <dd>− {formatPrice(order.discountAmount, currencySymbol)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-stone-600 dark:text-stone-400">Tax</dt>
            <dd className="text-stone-900 dark:text-stone-100">
              {formatPrice(order.taxAmount, currencySymbol)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-stone-600 dark:text-stone-400">Shipping</dt>
            <dd className="text-stone-900 dark:text-stone-100">
              {order.shippingAmount === 0 ? 'Free' : formatPrice(order.shippingAmount, currencySymbol)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-stone-200 pt-2 dark:border-stone-700">
            <dt className="font-semibold text-stone-900 dark:text-stone-50">Total</dt>
            <dd className="text-lg font-bold text-amber-700 dark:text-amber-500">
              {formatPrice(order.totalAmount, currencySymbol)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
          <h2 className="mb-3 text-sm font-semibold text-stone-900 dark:text-stone-50">Delivering to</h2>
          <address className="text-sm not-italic leading-relaxed text-stone-600 dark:text-stone-400">
            <span className="font-medium text-stone-900 dark:text-stone-100">{order.customerName}</span><br />
            {order.shippingLine1}<br />
            {order.shippingLine2 && <>{order.shippingLine2}<br /></>}
            {order.shippingCity}{order.shippingState ? `, ${order.shippingState}` : ''}<br />
            {order.shippingPostalCode && <>{order.shippingPostalCode}<br /></>}
            {order.shippingCountry}
          </address>
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800">
          <h2 className="mb-3 text-sm font-semibold text-stone-900 dark:text-stone-50">Contact</h2>
          <div className="space-y-1 text-sm text-stone-600 dark:text-stone-400">
            <p>{order.customerEmail}</p>
            <p>{order.customerPhone}</p>
            <p className="pt-2 capitalize">
              Payment method: {order.paymentMethod.replace('_', ' ')}
            </p>
          </div>
          {order.customerNote && (
            <div className="mt-3 border-t border-stone-100 pt-3 dark:border-stone-700">
              <p className="text-xs font-semibold text-stone-700 dark:text-stone-300">Your note</p>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">{order.customerNote}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
