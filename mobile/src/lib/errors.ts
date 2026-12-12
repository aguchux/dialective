/**
 * api's global HttpExceptionFilter normalizes every error to
 * {statusCode, message, error, path, timestamp} and forwards any extra
 * fields a thrown exception attached (qracRequired, requiredCourses,
 * insufficientBalance, ...) at the top level -- `data` keeps all of it.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly data: Record<string, unknown>;

  constructor(status: number, data: Record<string, unknown>, fallback: string) {
    super(messageFrom(data) ?? fallback);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

function messageFrom(data: Record<string, unknown>): string | null {
  const raw = data.message;
  if (Array.isArray(raw)) return raw.filter((m) => typeof m === 'string').join('\n') || null;
  return typeof raw === 'string' && raw.length > 0 ? raw : null;
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Please try again.') {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message) {
    // fetch() rejects with a TypeError on no connectivity / DNS failure.
    if (err.name === 'TypeError') return 'Network error. Check your connection and try again.';
    return err.message;
  }
  return fallback;
}

export interface RequiredCourse {
  id: string;
  title: string;
  slug?: string;
}

export function isQracRequired(err: unknown): err is ApiError {
  return err instanceof ApiError && err.data.qracRequired === true;
}

export function qracChecklist(err: unknown): string[] {
  if (!(err instanceof ApiError) || !Array.isArray(err.data.qracChecklist)) return [];
  return err.data.qracChecklist.filter((item): item is string => typeof item === 'string');
}

export function requiredCourses(err: unknown): RequiredCourse[] | null {
  if (!(err instanceof ApiError) || !Array.isArray(err.data.requiredCourses)) return null;
  const list = err.data.requiredCourses as RequiredCourse[];
  return list.length > 0 ? list : null;
}

export function isInsufficientBalance(err: unknown): boolean {
  return err instanceof ApiError && err.data.insufficientBalance === true;
}

/** Stable sentinel WordsService.nextAssignment throws when the pool is empty. */
export function isNoWordsAvailable(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404 && err.message === 'NO_WORDS_AVAILABLE';
}

/** DomainConversationsService.nextPrompt: nothing in the pool for this dialect. */
export function isNoDomainPrompts(err: unknown): boolean {
  return err instanceof ApiError && err.message === 'NO_DOMAIN_PROMPTS_AVAILABLE';
}

/** The trainer has cycled the prompt pool the maximum number of times. */
export function isPoolExhausted(err: unknown): boolean {
  return err instanceof ApiError && err.data.poolExhausted === true;
}

/** WordValidationService.nextItem: no recordings waiting for validation. */
export function isNoValidationItems(err: unknown): boolean {
  return err instanceof ApiError && err.message === 'NO_VALIDATION_ITEMS_AVAILABLE';
}
