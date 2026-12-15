export interface HttpError extends Error {
  status: number;
}

/**
 * Creates an Error that carries the HTTP status as an own property.
 *
 * Server functions serialize thrown errors with their own properties, so the
 * status survives the trip to the browser and can drive retry decisions.
 */
export function createHttpError(message: string, status: number): HttpError {
  return Object.assign(new Error(message), { status });
}

export function getErrorStatus(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;

  const { status } = error as { status?: unknown };

  return typeof status === 'number' ? status : undefined;
}
