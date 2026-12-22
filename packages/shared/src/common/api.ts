/**
 * Standard API envelope types shared across every endpoint.
 * The backend error-handler serializes failures into ApiError; controllers
 * wrap success payloads so the frontend always parses a predictable shape.
 */

export interface ApiError {
  error: {
    code: string;
    message: string;
    /** Field-level validation issues, when applicable. */
    details?: Array<{ path: string; message: string }>;
  };
}

export interface HealthResponse {
  /** 'degraded' when a dependency is unreachable but the process is alive. */
  status: 'ok' | 'degraded';
  service: string;
  timestamp: string;
  db: 'up' | 'down';
}
