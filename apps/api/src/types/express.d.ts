/** Augment Express Request with the authenticated user set by requireAuth. */
export {};

declare global {
  namespace Express {
    interface Request {
      user?: { id: string };
    }
  }
}
