export const FULL_NAME_MAX_LENGTH = 100;

/**
 * Formats a student name for display across the mobile UI without mutating
 * underlying database records, capping rendered output at 100 characters.
 */
export function formatStudentDisplayName(
  name?: string | null,
  fallback = 'Student'
): string {
  if (!name || typeof name !== 'string') return fallback;
  const trimmed = name.trim();
  if (!trimmed) return fallback;
  if (trimmed.length <= FULL_NAME_MAX_LENGTH) return trimmed;
  return `${trimmed.slice(0, FULL_NAME_MAX_LENGTH - 1).trimEnd()}…`;
}
