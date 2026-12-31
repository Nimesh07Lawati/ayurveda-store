/**
 * CMS audit trail.
 *
 * Called after every content mutation made through the admin panel. Failures
 * are logged but never propagated: an audit write must not be able to fail a
 * product save the admin already saw succeed.
 */
import { query } from '../config/db.js';
import logger from './logger.js';

/**
 * @param {object} params
 * @param {object|undefined} params.user        The acting admin (req.user).
 * @param {string} params.action                'create' | 'update' | 'delete' | 'login' | ...
 * @param {string} params.entityType            'product' | 'page' | 'setting' | ...
 * @param {string} [params.entityId]
 * @param {string} [params.entityLabel]         Human name, so the log reads well.
 * @param {object} [params.changes]             { before, after } diff.
 * @param {string} [params.ip]
 */
export async function recordAudit({ user, action, entityType, entityId, entityLabel, changes, ip }) {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, user_email, action, entity_type, entity_id, entity_label, changes, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        user?.id ?? null,
        user?.email ?? null,
        action,
        entityType,
        entityId ? String(entityId) : null,
        entityLabel ?? null,
        changes ? JSON.stringify(changes) : null,
        ip ?? null,
      ],
    );
  } catch (error) {
    logger.error('Failed to write audit log', { message: error.message, action, entityType });
  }
}

/**
 * Reduce a before/after pair to only the fields that actually changed, so the
 * audit log stays readable instead of echoing whole rows.
 */
export function diffFields(before = {}, after = {}) {
  const changed = {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const from = before[key];
    const to = after[key];
    if (JSON.stringify(from) !== JSON.stringify(to)) {
      changed[key] = { from, to };
    }
  }
  return Object.keys(changed).length ? changed : null;
}

export default { recordAudit, diffFields };
