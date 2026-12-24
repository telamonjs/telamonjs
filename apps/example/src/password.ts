/**
 * How this app stores passwords: the seed, sign-in, the users module and the
 * invitations all go through here, so the algorithm changes in one place. (Keep
 * `verifyPassword` accepting the hashes already stored.) Server-only: the
 * minimum length, which forms read too, is in `password-policy.ts`.
 */
import bcrypt from 'bcryptjs'

export const hashPassword = (password: string): Promise<string> => bcrypt.hash(password, 10)

export const verifyPassword = (password: string, hash: string): Promise<boolean> => bcrypt.compare(password, hash)
