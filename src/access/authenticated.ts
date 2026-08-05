import type { Access } from 'payload'

/**
 * Logged-in Payload users only.
 *
 * This is the whole write rule for the project: "only authenticated users write
 * anything". There is no roles matrix — see the map's "Out of scope".
 */
export const authenticated: Access = ({ req: { user } }) => Boolean(user)
