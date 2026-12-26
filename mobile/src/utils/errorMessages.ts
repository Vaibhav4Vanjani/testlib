export type ErrorContext = 'login' | 'load' | 'payment' | 'submit' | 'scan' | 'generic';

const CONTEXT_FALLBACKS: Record<ErrorContext, string> = {
  login: 'Unable to sign in right now. Please check your credentials and try again.',
  load: 'Unable to load the information. Please try again.',
  payment: 'Payment could not be completed. Please try again or contact support.',
  submit: 'Unable to save your changes right now. Please try again.',
  scan: 'Unable to verify attendance right now. Please try again.',
  generic: 'Something went wrong. Please try again.',
};

const TECHNICAL_PATTERNS: Array<{ pattern: RegExp; message: string }> = [
  {
    pattern: /fetch request has been canceled|request was aborted|aborterror|timed?\s*out|etimedout/i,
    message: 'Connection timed out. Please check your internet connection and try again.',
  },
  {
    pattern: /network request failed|failed to fetch|network\s*error|econnrefused|econnreset|enotfound|err_network|socket hang up/i,
    message: 'Unable to connect. Please check your internet connection and try again.',
  },
  {
    pattern: /token[_\s-]*expired|session[_\s-]*expired|jwt expired|invalid token/i,
    message: 'Your session has expired. Please log in again.',
  },
  {
    pattern: /^unauthorized$|request failed with status code 401|\b401\b/i,
    message: 'Your session has expired. Please log in again.',
  },
  {
    pattern: /invalid credentials|wrong password|incorrect password|user not found|invalid email or password/i,
    message: 'Invalid login credentials. Please check your email and password and try again.',
  },
  {
    pattern: /request failed with status code 5\d\d|internal server error|bad gateway|service unavailable|gateway timeout|\b50[0234]\b/i,
    message: "We're unable to process your request right now. Please try again shortly.",
  },
  {
    pattern: /unsupported formdata|unexpected token|json parse|syntaxerror|cannot read propert|null is not an object|undefined is not an object|is not a function|referenceerror|typeerror/i,
    message: 'Something went wrong. Please try again.',
  },
  {
    pattern: /mongoose|mongodb|cast to objectid|e11000|duplicate key|stack trace|at\s+\w+\s+\(/i,
    message: "We're unable to process your request right now. Please try again shortly.",
  },
  {
    pattern: /^something went wrong\.?$/i,
    message: 'Something went wrong. Please try again.',
  },
];

function extractRawMessage(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (typeof error === 'object') {
    const obj = error as Record<string, any>;
    if (typeof obj.error?.message === 'string') return obj.error.message;
    if (typeof obj.message === 'string') return obj.message;
    if (typeof obj.data?.error?.message === 'string') return obj.data.error.message;
  }
  return '';
}

function extractStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const obj = error as Record<string, any>;
  if (typeof obj.status === 'number') return obj.status;
  if (typeof obj.statusCode === 'number') return obj.statusCode;
  return undefined;
}

/**
 * Converts API, network, or runtime errors into concise user-friendly messages
 * while preserving safe backend validation messages.
 */
export function getFriendlyErrorMessage(
  error: unknown,
  context: ErrorContext = 'generic',
  fallbackOverride?: string
): string {
  const fallback = fallbackOverride || CONTEXT_FALLBACKS[context];
  const raw = extractRawMessage(error).trim();
  const status = extractStatusCode(error);

  if (status !== undefined) {
    if (status === 401) {
      return context === 'login'
        ? 'Invalid login credentials. Please check your email and password and try again.'
        : 'Your session has expired. Please log in again.';
    }
    if (status >= 500) {
      return "We're unable to process your request right now. Please try again shortly.";
    }
  }

  if (!raw) return fallback;

  if (context === 'login' && /unauthorized|invalid credentials|password|not found|incorrect/i.test(raw)) {
    return 'Invalid login credentials. Please check your email and password and try again.';
  }

  for (const rule of TECHNICAL_PATTERNS) {
    if (rule.pattern.test(raw)) {
      return rule.message;
    }
  }

  // Filter out raw URLs, file paths, or multi-line stack traces.
  if (/https?:\/\/|file:\/\/|[A-Za-z]:\\|\n\s+at\s+/i.test(raw)) {
    return fallback;
  }

  // Safe backend validation message (readable and bounded in length).
  if (raw.length <= 180) {
    return raw;
  }

  return fallback;
}
