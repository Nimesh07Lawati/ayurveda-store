/**
 * Authentication business logic.
 *
 * The controller layer handles HTTP (cookies, status codes); everything about
 * *what it means* to register or sign in lives here, so the same logic backs
 * both the JSON API and the CMS login form.
 */
import bcrypt from 'bcryptjs';
import env from '../../config/env.js';
import { query, queryOne } from '../../config/db.js';
import { ConflictError, UnauthorizedError, NotFoundError, BadRequestError } from '../../utils/errors.js';
import logger from '../../utils/logger.js';

/** Columns safe to return to a client — never includes password_hash. */
const PUBLIC_USER_COLUMNS = `
  id, email, first_name, last_name, phone, role, avatar_url,
  is_active, email_verified, last_login_at, created_at
`;

export const hashPassword = (plain) => bcrypt.hash(plain, env.auth.bcryptRounds);

/**
 * Register a new customer.
 *
 * @returns {Promise<object>} The created user (public columns).
 */
export async function registerUser({ email, password, firstName, lastName, phone }) {
  const existing = await queryOne('SELECT id FROM users WHERE lower(email) = lower($1)', [email]);
  if (existing) {
    throw new ConflictError('An account with that email already exists.');
  }

  const passwordHash = await hashPassword(password);

  const user = await queryOne(
    `INSERT INTO users (email, password_hash, first_name, last_name, phone, role)
     VALUES ($1, $2, $3, $4, $5, 'customer')
     RETURNING ${PUBLIC_USER_COLUMNS}`,
    [email, passwordHash, firstName, lastName ?? '', phone ?? null],
  );

  logger.info('User registered', { userId: user.id });
  return user;
}

/**
 * Verify credentials.
 *
 * Returns the user on success and throws a deliberately identical error for
 * "no such email" and "wrong password" — distinguishing them would let an
 * attacker enumerate which addresses have accounts.
 */
export async function verifyCredentials(email, password) {
  const user = await queryOne(
    `SELECT id, email, password_hash, first_name, last_name, phone, role, avatar_url, is_active
       FROM users WHERE lower(email) = lower($1)`,
    [email],
  );

  // Hash even when the user does not exist, so the response time does not
  // reveal whether the address is registered.
  const hash = user?.password_hash ?? '$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidinv';
  const matches = await bcrypt.compare(password, hash);

  if (!user || !matches) {
    throw new UnauthorizedError('Incorrect email or password.');
  }
  if (!user.is_active) {
    throw new UnauthorizedError('This account has been disabled. Please contact support.');
  }

  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);

  delete user.password_hash;
  return user;
}

/** Fetch a user by id (public columns only). */
export async function getUserById(userId) {
  const user = await queryOne(`SELECT ${PUBLIC_USER_COLUMNS} FROM users WHERE id = $1`, [userId]);
  if (!user) throw new NotFoundError('User');
  return user;
}

/** Update the signed-in user's own profile. */
export async function updateProfile(userId, patch) {
  const fields = [];
  const values = [];

  const columnFor = { firstName: 'first_name', lastName: 'last_name', phone: 'phone', avatarUrl: 'avatar_url' };

  for (const [key, column] of Object.entries(columnFor)) {
    if (patch[key] !== undefined) {
      values.push(patch[key]);
      fields.push(`${column} = $${values.length}`);
    }
  }

  if (fields.length === 0) return getUserById(userId);

  values.push(userId);
  return queryOne(
    `UPDATE users SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING ${PUBLIC_USER_COLUMNS}`,
    values,
  );
}

/**
 * Change a password after re-verifying the current one.
 *
 * The caller is responsible for revoking refresh tokens afterwards — see the
 * controller, which signs every other device out.
 */
export async function changePassword(userId, currentPassword, newPassword) {
  const row = await queryOne('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (!row) throw new NotFoundError('User');

  const matches = await bcrypt.compare(currentPassword, row.password_hash);
  if (!matches) throw new UnauthorizedError('Your current password is incorrect.');

  const samePassword = await bcrypt.compare(newPassword, row.password_hash);
  if (samePassword) throw new BadRequestError('Choose a password different from your current one.');

  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(newPassword), userId]);
  logger.info('Password changed', { userId });
}

export default { registerUser, verifyCredentials, getUserById, updateProfile, changePassword, hashPassword };
