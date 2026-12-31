/**
 * Store operations: reviews, coupons, media, messages, subscribers, users,
 * audit log.
 *
 * Grouped into one module because each is a thin list-and-act screen; splitting
 * them into seven files would add navigation cost without adding clarity.
 */
import bcrypt from 'bcryptjs';
import env from '../../config/env.js';
import { query, queryOne, queryMany } from '../../config/db.js';
import asyncHandler from '../../utils/async-handler.js';
import { recordAudit } from '../../utils/audit.js';
import { NotFoundError, BadRequestError } from '../../utils/errors.js';
import { parsePagination, buildPaginationMeta } from '../../utils/pagination.js';
import { createUploader, publicUrlFor, deleteUploadedFile } from '../../middleware/upload.js';
import * as reviewService from '../reviews/review.service.js';
import { renderPage, checkbox, nullIfBlank } from './admin.helpers.js';

const upload = createUploader('media');

// ═══════════════════════════════ reviews ═══════════════════════════════════

/** GET /admin/reviews */
export const listReviews = asyncHandler(async (req, res) => {
  const { reviews, meta } = await reviewService.listAllReviews({
    page: req.query.page ?? 1,
    limit: 20,
    status: req.query.status || undefined,
  });

  return renderPage(res, 'pages/store/reviews', {
    title: 'Reviews',
    subtitle: `${counts(reviews)} · ${meta.pagination.total} total`,
    reviews,
    meta,
    query: req.query,
  });
});

const counts = (reviews) => {
  const pending = reviews.filter((review) => !review.is_approved).length;
  return pending > 0 ? `${pending} awaiting moderation on this page` : 'All reviews on this page are approved';
};

/** POST /admin/reviews/:id/approve */
export const approveReview = asyncHandler(async (req, res) => {
  const review = await reviewService.setApproval(req.params.id, true);

  await recordAudit({
    user: req.user, action: 'approve', entityType: 'review',
    entityId: review.id, entityLabel: `${review.rating}★ by ${review.author_name}`, ip: req.ip,
  });

  // The rating cache is refreshed by a database trigger, so the product's
  // public score moves the moment this commits.
  return res.flashRedirect('success', 'Review approved and now visible on the storefront.', backTo(req, '/admin/reviews'));
});

/** POST /admin/reviews/:id/reject — unapprove without deleting. */
export const rejectReview = asyncHandler(async (req, res) => {
  const review = await reviewService.setApproval(req.params.id, false);

  await recordAudit({
    user: req.user, action: 'reject', entityType: 'review',
    entityId: review.id, entityLabel: `${review.rating}★ by ${review.author_name}`, ip: req.ip,
  });

  return res.flashRedirect('success', 'Review hidden from the storefront.', backTo(req, '/admin/reviews'));
});

/** POST /admin/reviews/:id/reply */
export const replyReview = asyncHandler(async (req, res) => {
  if (!req.body.reply?.trim()) {
    return res.flashRedirect('error', 'Write a reply before saving.', backTo(req, '/admin/reviews'));
  }

  await reviewService.replyToReview(req.params.id, req.body.reply);
  return res.flashRedirect('success', 'Reply published beneath the review.', backTo(req, '/admin/reviews'));
});

/** POST /admin/reviews/:id/delete */
export const deleteReview = asyncHandler(async (req, res) => {
  await reviewService.deleteReview(req.params.id);

  await recordAudit({
    user: req.user, action: 'delete', entityType: 'review',
    entityId: req.params.id, ip: req.ip,
  });

  return res.flashRedirect('success', 'Review deleted.', backTo(req, '/admin/reviews'));
});

// ═══════════════════════════════ coupons ═══════════════════════════════════

/** GET /admin/coupons */
export const listCoupons = asyncHandler(async (_req, res) => {
  const coupons = await queryMany(`
    SELECT c.*,
           (SELECT COUNT(*)::int FROM orders o
             WHERE upper(o.coupon_code) = upper(c.code)
               AND o.status NOT IN ('cancelled', 'refunded')) AS orders_used
      FROM coupons c
     ORDER BY c.is_active DESC, c.created_at DESC
  `);

  return renderPage(res, 'pages/store/coupons', {
    title: 'Coupons',
    subtitle: `${coupons.length} discount code${coupons.length === 1 ? '' : 's'}`,
    pageActions: '<a class="btn btn-primary" href="/admin/coupons/new">+ New coupon</a>',
    coupons,
  });
});

/** GET /admin/coupons/new  and  /admin/coupons/:id/edit */
export const showCouponForm = asyncHandler(async (req, res) => {
  const coupon = req.params.id ? await queryOne('SELECT * FROM coupons WHERE id = $1', [req.params.id]) : null;
  if (req.params.id && !coupon) throw new NotFoundError('Coupon');

  return renderPage(res, 'pages/store/coupon-form', {
    title: coupon ? coupon.code : 'New coupon',
    coupon,
    values: coupon
      ? {
          ...coupon,
          discountType: coupon.discount_type,
          discountValue: coupon.discount_value,
          minOrderAmount: coupon.min_order_amount,
          maxDiscountAmount: coupon.max_discount_amount,
          usageLimit: coupon.usage_limit,
          usageLimitPerUser: coupon.usage_limit_per_user,
          isActive: coupon.is_active,
          // datetime-local inputs need "YYYY-MM-DDTHH:mm", not an ISO string.
          expiresAt: coupon.expires_at ? toLocalInput(coupon.expires_at) : '',
        }
      : { discountType: 'percentage', isActive: true, usageLimitPerUser: 1, minOrderAmount: 0 },
  });
});

const toLocalInput = (value) => new Date(value).toISOString().slice(0, 16);

/** Shared validation for coupon create/update. */
function readCouponForm(body) {
  const code = String(body.code ?? '').trim().toUpperCase();
  const discountType = body.discountType === 'fixed' ? 'fixed' : 'percentage';
  const discountValue = Number(body.discountValue);

  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) {
    throw new BadRequestError('Code must be 3-40 characters: letters, numbers, hyphen or underscore.');
  }
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    throw new BadRequestError('Discount value must be greater than zero.');
  }
  if (discountType === 'percentage' && discountValue > 100) {
    throw new BadRequestError('A percentage discount cannot exceed 100.');
  }

  return {
    code,
    description: nullIfBlank(body.description),
    discountType,
    discountValue,
    minOrderAmount: Number(body.minOrderAmount) || 0,
    maxDiscountAmount: body.maxDiscountAmount ? Number(body.maxDiscountAmount) : null,
    usageLimit: body.usageLimit ? Number(body.usageLimit) : null,
    usageLimitPerUser: Number(body.usageLimitPerUser) || 1,
    isActive: checkbox(body.isActive),
    expiresAt: nullIfBlank(body.expiresAt),
  };
}

/** POST /admin/coupons */
export const createCoupon = asyncHandler(async (req, res) => {
  let data;
  try {
    data = readCouponForm(req.body);
  } catch (error) {
    return res.flashRedirect('error', error.message, '/admin/coupons/new');
  }

  const existing = await queryOne('SELECT id FROM coupons WHERE upper(code) = $1', [data.code]);
  if (existing) return res.flashRedirect('error', `Coupon "${data.code}" already exists.`, '/admin/coupons/new');

  const coupon = await queryOne(
    `INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount,
                          max_discount_amount, usage_limit, usage_limit_per_user, is_active, expires_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [data.code, data.description, data.discountType, data.discountValue, data.minOrderAmount,
     data.maxDiscountAmount, data.usageLimit, data.usageLimitPerUser, data.isActive, data.expiresAt],
  );

  await recordAudit({
    user: req.user, action: 'create', entityType: 'coupon',
    entityId: coupon.id, entityLabel: coupon.code, ip: req.ip,
  });

  return res.flashRedirect('success', `Coupon "${coupon.code}" created.`, '/admin/coupons');
});

/** POST /admin/coupons/:id */
export const updateCoupon = asyncHandler(async (req, res) => {
  let data;
  try {
    data = readCouponForm(req.body);
  } catch (error) {
    return res.flashRedirect('error', error.message, `/admin/coupons/${req.params.id}/edit`);
  }

  const coupon = await queryOne(
    `UPDATE coupons
        SET code = $1, description = $2, discount_type = $3, discount_value = $4,
            min_order_amount = $5, max_discount_amount = $6, usage_limit = $7,
            usage_limit_per_user = $8, is_active = $9, expires_at = $10
      WHERE id = $11 RETURNING *`,
    [data.code, data.description, data.discountType, data.discountValue, data.minOrderAmount,
     data.maxDiscountAmount, data.usageLimit, data.usageLimitPerUser, data.isActive, data.expiresAt,
     req.params.id],
  );
  if (!coupon) throw new NotFoundError('Coupon');

  await recordAudit({
    user: req.user, action: 'update', entityType: 'coupon',
    entityId: coupon.id, entityLabel: coupon.code, ip: req.ip,
  });

  return res.flashRedirect('success', `Coupon "${coupon.code}" saved.`, '/admin/coupons');
});

/** POST /admin/coupons/:id/delete */
export const deleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await queryOne('DELETE FROM coupons WHERE id = $1 RETURNING code', [req.params.id]);
  if (!coupon) throw new NotFoundError('Coupon');

  await recordAudit({ user: req.user, action: 'delete', entityType: 'coupon', entityLabel: coupon.code, ip: req.ip });
  return res.flashRedirect('success', `Coupon "${coupon.code}" deleted.`, '/admin/coupons');
});

// ════════════════════════════ media library ═══════════════════════════════

/** GET /admin/media */
export const listMedia = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query, 24);

  const [countRow, assets] = await Promise.all([
    queryOne('SELECT COUNT(*)::int AS total FROM media_assets'),
    queryMany(
      `SELECT m.*, u.first_name AS uploader
         FROM media_assets m
         LEFT JOIN users u ON u.id = m.uploaded_by
        ORDER BY m.created_at DESC
        LIMIT $1 OFFSET $2`,
      [pagination.limit, pagination.offset],
    ),
  ]);

  return renderPage(res, 'pages/store/media', {
    title: 'Media library',
    subtitle: `${countRow.total} file${countRow.total === 1 ? '' : 's'} · max ${Math.round(env.uploads.maxBytes / 1024 / 1024)} MB each`,
    assets,
    meta: buildPaginationMeta(pagination, countRow.total),
    query: req.query,
  });
});

/** POST /admin/media */
export const uploadMedia = [
  upload.array('files', 10),
  asyncHandler(async (req, res) => {
    if (!req.files?.length) {
      return res.flashRedirect('error', 'Choose at least one file to upload.', '/admin/media');
    }

    for (const file of req.files) {
      await query(
        `INSERT INTO media_assets (filename, original_name, url, mime_type, size_bytes, folder, alt_text, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,'media',$6,$7)`,
        [
          file.filename,
          file.originalname,
          publicUrlFor('media', file.filename),
          file.mimetype,
          file.size,
          nullIfBlank(req.body.altText) ?? '',
          req.user.id,
        ],
      );
    }

    await recordAudit({
      user: req.user, action: 'upload', entityType: 'media',
      entityLabel: `${req.files.length} file(s)`, ip: req.ip,
    });

    return res.flashRedirect('success', `${req.files.length} file${req.files.length === 1 ? '' : 's'} uploaded.`, '/admin/media');
  }),
];

/** POST /admin/media/:id/delete */
export const deleteMedia = asyncHandler(async (req, res) => {
  const asset = await queryOne('SELECT * FROM media_assets WHERE id = $1', [req.params.id]);
  if (!asset) throw new NotFoundError('Media asset');

  // Warn rather than silently breaking a product page that uses this image.
  const inUse = await queryOne('SELECT COUNT(*)::int AS count FROM product_images WHERE url = $1', [asset.url]);

  await query('DELETE FROM media_assets WHERE id = $1', [req.params.id]);
  deleteUploadedFile(asset.url);

  const warning = inUse.count > 0
    ? ` Warning: it was still used by ${inUse.count} product image(s).`
    : '';

  return res.flashRedirect('success', `"${asset.original_name}" deleted.${warning}`, '/admin/media');
});

// ══════════════════════════ contact messages ═══════════════════════════════

/** GET /admin/messages */
export const listMessages = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query, 20);
  const showArchived = req.query.archived === 'true';

  const [countRow, messages] = await Promise.all([
    queryOne('SELECT COUNT(*)::int AS total FROM contact_messages WHERE is_archived = $1', [showArchived]),
    queryMany(
      `SELECT * FROM contact_messages
        WHERE is_archived = $1
        ORDER BY is_read ASC, created_at DESC
        LIMIT $2 OFFSET $3`,
      [showArchived, pagination.limit, pagination.offset],
    ),
  ]);

  return renderPage(res, 'pages/store/messages', {
    title: showArchived ? 'Archived messages' : 'Messages',
    subtitle: `${countRow.total} message${countRow.total === 1 ? '' : 's'}`,
    messages,
    meta: buildPaginationMeta(pagination, countRow.total),
    showArchived,
    query: req.query,
  });
});

/** GET /admin/messages/:id */
export const showMessage = asyncHandler(async (req, res) => {
  // Opening a message marks it read, which is what the sidebar badge counts.
  const message = await queryOne(
    'UPDATE contact_messages SET is_read = TRUE WHERE id = $1 RETURNING *',
    [req.params.id],
  );
  if (!message) throw new NotFoundError('Message');

  return renderPage(res, 'pages/store/message-detail', {
    title: message.subject,
    subtitle: `From ${message.first_name} ${message.last_name}`.trim(),
    message,
  });
});

export const markMessageRead = asyncHandler(async (req, res) => {
  await query('UPDATE contact_messages SET is_read = $1 WHERE id = $2', [checkbox(req.body.isRead), req.params.id]);
  return res.flashRedirect('success', 'Message updated.', '/admin/messages');
});

export const archiveMessage = asyncHandler(async (req, res) => {
  const message = await queryOne(
    'UPDATE contact_messages SET is_archived = NOT is_archived WHERE id = $1 RETURNING is_archived',
    [req.params.id],
  );
  if (!message) throw new NotFoundError('Message');

  return res.flashRedirect(
    'success',
    message.is_archived ? 'Message archived.' : 'Message restored to the inbox.',
    '/admin/messages',
  );
});

export const deleteMessage = asyncHandler(async (req, res) => {
  await query('DELETE FROM contact_messages WHERE id = $1', [req.params.id]);
  return res.flashRedirect('success', 'Message deleted.', '/admin/messages');
});

// ═══════════════════════════ subscribers ═══════════════════════════════════

/** GET /admin/subscribers */
export const listSubscribers = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query, 50);

  const [countRow, subscribers] = await Promise.all([
    queryOne(`
      SELECT COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE is_subscribed)::int AS active
        FROM newsletter_subscribers
    `),
    queryMany(
      'SELECT * FROM newsletter_subscribers ORDER BY created_at DESC LIMIT $1 OFFSET $2',
      [pagination.limit, pagination.offset],
    ),
  ]);

  return renderPage(res, 'pages/store/subscribers', {
    title: 'Subscribers',
    subtitle: `${countRow.active} active of ${countRow.total} total`,
    subscribers,
    meta: buildPaginationMeta(pagination, countRow.total),
    query: req.query,
  });
});

export const deleteSubscriber = asyncHandler(async (req, res) => {
  await query('DELETE FROM newsletter_subscribers WHERE id = $1', [req.params.id]);
  return res.flashRedirect('success', 'Subscriber removed.', '/admin/subscribers');
});

// ══════════════════════════════ users ═════════════════════════════════════

/** GET /admin/users */
export const listUsers = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query, 25);

  const [countRow, users] = await Promise.all([
    queryOne('SELECT COUNT(*)::int AS total FROM users'),
    queryMany(
      `SELECT u.id, u.email, u.first_name, u.last_name, u.phone, u.role,
              u.is_active, u.last_login_at, u.created_at,
              (SELECT COUNT(*)::int FROM orders WHERE user_id = u.id) AS order_count
         FROM users u
        ORDER BY
          CASE u.role WHEN 'admin' THEN 1 WHEN 'staff' THEN 2 ELSE 3 END,
          u.created_at DESC
        LIMIT $1 OFFSET $2`,
      [pagination.limit, pagination.offset],
    ),
  ]);

  return renderPage(res, 'pages/store/users', {
    title: 'Users',
    subtitle: `${countRow.total} account${countRow.total === 1 ? '' : 's'}`,
    users,
    meta: buildPaginationMeta(pagination, countRow.total),
    query: req.query,
  });
});

/** POST /admin/users — invite a staff member. */
export const createUser = asyncHandler(async (req, res) => {
  const email = String(req.body.email ?? '').trim().toLowerCase();
  const password = String(req.body.password ?? '');
  const role = ['staff', 'admin'].includes(req.body.role) ? req.body.role : 'staff';

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return res.flashRedirect('error', 'Enter a valid email address.', '/admin/users');
  }
  if (password.length < 8) {
    return res.flashRedirect('error', 'Password must be at least 8 characters.', '/admin/users');
  }

  const existing = await queryOne('SELECT id FROM users WHERE lower(email) = $1', [email]);
  if (existing) return res.flashRedirect('error', 'An account with that email already exists.', '/admin/users');

  const user = await queryOne(
    `INSERT INTO users (email, password_hash, first_name, last_name, role, is_active, email_verified)
     VALUES ($1,$2,$3,$4,$5,TRUE,TRUE) RETURNING id, email, role`,
    [
      email,
      await bcrypt.hash(password, env.auth.bcryptRounds),
      String(req.body.firstName ?? '').trim() || 'Team',
      String(req.body.lastName ?? '').trim() || 'Member',
      role,
    ],
  );

  await recordAudit({
    user: req.user, action: 'create', entityType: 'user',
    entityId: user.id, entityLabel: `${user.email} (${user.role})`, ip: req.ip,
  });

  return res.flashRedirect('success', `${user.email} added as ${user.role}.`, '/admin/users');
});

/** POST /admin/users/:id/role */
export const updateUserRole = asyncHandler(async (req, res) => {
  const role = req.body.role;
  if (!['customer', 'staff', 'admin'].includes(role)) {
    return res.flashRedirect('error', 'Choose a valid role.', '/admin/users');
  }

  // Guard against an admin removing their own access and locking themselves out.
  if (req.params.id === req.user.id && role !== 'admin') {
    return res.flashRedirect('error', 'You cannot remove your own admin role.', '/admin/users');
  }

  // There must always be at least one active admin left.
  if (role !== 'admin') {
    const admins = await queryOne(
      "SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND is_active AND id <> $1",
      [req.params.id],
    );
    if (admins.count === 0) {
      return res.flashRedirect('error', 'At least one active admin must remain.', '/admin/users');
    }
  }

  const user = await queryOne('UPDATE users SET role = $1 WHERE id = $2 RETURNING email, role', [role, req.params.id]);
  if (!user) throw new NotFoundError('User');

  await recordAudit({
    user: req.user, action: 'update_role', entityType: 'user',
    entityId: req.params.id, entityLabel: user.email,
    changes: { role: { to: role } }, ip: req.ip,
  });

  return res.flashRedirect('success', `${user.email} is now ${user.role}.`, '/admin/users');
});

/** POST /admin/users/:id/toggle */
export const toggleUserActive = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) {
    return res.flashRedirect('error', 'You cannot deactivate your own account.', '/admin/users');
  }

  const target = await queryOne('SELECT role, is_active FROM users WHERE id = $1', [req.params.id]);
  if (!target) throw new NotFoundError('User');

  if (target.role === 'admin' && target.is_active) {
    const admins = await queryOne(
      "SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND is_active AND id <> $1",
      [req.params.id],
    );
    if (admins.count === 0) {
      return res.flashRedirect('error', 'At least one active admin must remain.', '/admin/users');
    }
  }

  const user = await queryOne(
    'UPDATE users SET is_active = NOT is_active WHERE id = $1 RETURNING email, is_active',
    [req.params.id],
  );

  // Deactivating must take effect now, not when the access token expires.
  if (!user.is_active) {
    await query('UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [
      req.params.id,
    ]);
  }

  await recordAudit({
    user: req.user, action: user.is_active ? 'activate' : 'deactivate',
    entityType: 'user', entityId: req.params.id, entityLabel: user.email, ip: req.ip,
  });

  return res.flashRedirect(
    'success',
    `${user.email} ${user.is_active ? 'reactivated' : 'deactivated and signed out everywhere'}.`,
    '/admin/users',
  );
});

// ════════════════════════════ audit log ═══════════════════════════════════

/** GET /admin/audit */
export const listAuditLog = asyncHandler(async (req, res) => {
  const pagination = parsePagination(req.query, 50);
  const conditions = [];
  const params = [];

  if (req.query.entityType) {
    params.push(req.query.entityType);
    conditions.push(`entity_type = $${params.length}`);
  }
  if (req.query.action) {
    params.push(req.query.action);
    conditions.push(`action = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRow, entries, entityTypes] = await Promise.all([
    queryOne(`SELECT COUNT(*)::int AS total FROM audit_logs ${where}`, params),
    queryMany(
      `SELECT * FROM audit_logs ${where} ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pagination.limit, pagination.offset],
    ),
    queryMany('SELECT DISTINCT entity_type FROM audit_logs ORDER BY entity_type'),
  ]);

  return renderPage(res, 'pages/store/audit', {
    title: 'Audit log',
    subtitle: 'Every change made through the CMS',
    entries,
    entityTypes,
    meta: buildPaginationMeta(pagination, countRow.total),
    query: req.query,
  });
});

// ───────────────────────────── local helpers ─────────────────────────────────

/**
 * Return the admin to the page they acted from.
 *
 * The referer is only trusted when it is same-origin and under /admin, so it
 * cannot be used to bounce a logged-in admin to an external site.
 */
function backTo(req, fallback) {
  const referer = req.get('referer');
  if (!referer) return fallback;
  try {
    const url = new URL(referer);
    if (url.host !== req.get('host')) return fallback;
    return url.pathname.startsWith('/admin') ? url.pathname + url.search : fallback;
  } catch {
    return fallback;
  }
}

export default {
  listReviews, approveReview, rejectReview, replyReview, deleteReview,
  listCoupons, showCouponForm, createCoupon, updateCoupon, deleteCoupon,
  listMedia, uploadMedia, deleteMedia,
  listMessages, showMessage, markMessageRead, archiveMessage, deleteMessage,
  listSubscribers, deleteSubscriber,
  listUsers, createUser, updateUserRole, toggleUserActive,
  listAuditLog,
};
