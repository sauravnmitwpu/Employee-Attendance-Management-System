/**
 * Date & Time utilities for authoritative server-side business dates.
 * Does not rely on client local browser timestamps.
 */

export function getBusinessToday(): string {
  const timezone = process.env.BUSINESS_TIMEZONE || 'UTC';
  
  try {
    // Formats into YYYY-MM-DD using Intl with configured timezone
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    return formatter.format(new Date());
  } catch {
    // Fallback to standard ISO UTC date
    return new Date().toISOString().split('T')[0];
  }
}

export function isValidDateFormat(dateStr: string): boolean {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const d = new Date(dateStr + 'T00:00:00Z');
  return !isNaN(d.getTime());
}

export function sanitizeCsvField(value: any): string {
  if (value === null || value === undefined) return '""';
  let str = String(value);
  // Mitigate CSV Formula Injection: prepend quote if starting with =, +, -, @, \t, \r
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  // Escape double quotes by doubling them
  str = str.replace(/"/g, '""');
  return `"${str}"`;
}
