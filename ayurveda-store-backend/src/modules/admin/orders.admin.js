/**
 * Order management.
 *
 * Status changes go through `order.service.updateOrderStatus`, which enforces
 * the allowed transitions and returns stock on cancellation. The CMS only
 * offers the transitions that service would accept, so an admin never sees a
 * button that produces an error.
 */
import { queryOne, queryMany } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { recordAudit } from '../../utils/audit.js';
import { NotFoundError } from '../../utils/errors.js';
import * as orderService from '../orders/order.service.js';
import { renderPage, nullIfBlank } from './admin.helpers.js';

/** GET /admin/orders */
export const listOrders = asyncHandler(async (req, res) => {
  const filters = {
    page: req.query.page ?? 1,
    limit: 20,
    status: req.query.status || undefined,
    paymentStatus: req.query.paymentStatus || undefined,
    search: req.query.search || undefined,
    from: req.query.from || undefined,
    to: req.query.to || undefined,
  };

  const [{ orders, meta }, summary] = await Promise.all([
    orderService.listOrders(filters),
    queryOne(`
      SELECT COUNT(*) FILTER (WHERE status = 'pending')::int    AS pending,
             COUNT(*) FILTER (WHERE status = 'confirmed')::int  AS confirmed,
             COUNT(*) FILTER (WHERE status = 'processing')::int AS processing,
             COUNT(*) FILTER (WHERE status = 'shipped')::int    AS shipped,
             COUNT(*) FILTER (WHERE status = 'delivered')::int  AS delivered,
             COUNT(*) FILTER (WHERE status = 'cancelled')::int  AS cancelled
        FROM orders
    `),
  ]);

  return renderPage(res, 'pages/orders/index', {
    title: 'Orders',
    subtitle: `${meta.pagination.total} order${meta.pagination.total === 1 ? '' : 's'}`,
    orders,
    meta,
    summary,
    query: req.query,
  });
});

/** GET /admin/orders/:id */
export const showOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrder(req.params.id, { isStaff: true });

  // Only offer transitions the service will actually permit.
  const nextStatuses = orderService.allowedNextStatuses(order.status);

  return renderPage(res, 'pages/orders/detail', {
    title: order.order_number,
    subtitle: `Placed ${new Date(order.placed_at).toLocaleString('en-GB')}`,
    order,
    nextStatuses,
  });
});

/** POST /admin/orders/:id/status */
export const updateStatus = asyncHandler(async (req, res) => {
  const { status, note } = req.body;

  let order;
  try {
    order = await orderService.updateOrderStatus(req.params.id, status, {
      note: nullIfBlank(note),
      changedBy: req.user.id,
    });
  } catch (error) {
    return res.flashRedirect('error', error.message, `/admin/orders/${req.params.id}`);
  }

  await recordAudit({
    user: req.user, action: 'update_status', entityType: 'order',
    entityId: order.id, entityLabel: order.order_number,
    changes: { status: { to: status }, note: nullIfBlank(note) }, ip: req.ip,
  });

  const stockNote = ['cancelled', 'refunded'].includes(status) ? ' Reserved stock has been returned.' : '';
  return res.flashRedirect('success', `Order marked as ${status}.${stockNote}`, `/admin/orders/${order.id}`);
});

/** POST /admin/orders/:id/payment */
export const updatePayment = asyncHandler(async (req, res) => {
  const order = await orderService.updatePaymentStatus(
    req.params.id,
    req.body.paymentStatus,
    nullIfBlank(req.body.paymentReference),
  );

  await recordAudit({
    user: req.user, action: 'update_payment', entityType: 'order',
    entityId: order.id, entityLabel: order.order_number,
    changes: { paymentStatus: req.body.paymentStatus }, ip: req.ip,
  });

  return res.flashRedirect('success', `Payment marked as ${req.body.paymentStatus}.`, `/admin/orders/${order.id}`);
});

/** POST /admin/orders/:id/tracking */
export const updateTracking = asyncHandler(async (req, res) => {
  const tracking = nullIfBlank(req.body.trackingNumber);
  const order = await orderService.setTrackingNumber(req.params.id, tracking);

  await recordAudit({
    user: req.user, action: 'set_tracking', entityType: 'order',
    entityId: order.id, entityLabel: order.order_number,
    changes: { trackingNumber: tracking }, ip: req.ip,
  });

  return res.flashRedirect('success', 'Tracking number saved.', `/admin/orders/${order.id}`);
});

/** POST /admin/orders/:id/note — internal note, never shown to the customer. */
export const updateNote = asyncHandler(async (req, res) => {
  const order = await queryOne('SELECT id, order_number FROM orders WHERE id = $1', [req.params.id]);
  if (!order) throw new NotFoundError('Order');

  await orderService.setAdminNote(req.params.id, nullIfBlank(req.body.adminNote));
  return res.flashRedirect('success', 'Internal note saved.', `/admin/orders/${order.id}`);
});

export default { listOrders, showOrder, updateStatus, updatePayment, updateTracking, updateNote };
