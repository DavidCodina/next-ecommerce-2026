///////////////////////////////////////////////////////////////////////////
//
// It converts a number into a string formatted the way numbers are conventionally
// written in US English, which mainly means adding comma thousands separators
// and using a period for decimals.
//
// Details:
//
//   - Return type is a string, not a number. So formatNumber(1234) gives "1,234", which you can’t do math on.
//   - Rounding: by default, Intl.NumberFormat shows at most 3 decimal places, so formatNumber(3.14159) returns "3.142". Trailing zeros are dropped (formatNumber(5.0) is "5").
//   - Locale is fixed to 'en-US', so a user in Germany would still see 1,234.5 rather than 1.234,5.
//   - Special values: NaN becomes "NaN" and Infinity becomes "∞".
//
// Usage:
//
//   formatNumber(1234)          // "1,234"
//   formatNumber(1234567.891)   // "1,234,567.891"
//   formatNumber(0.5)           // "0.5"
//   formatNumber(-9876543)      // "-9,876,543"
//   formatNumber(1000000)       // "1,000,000"
//
///////////////////////////////////////////////////////////////////////////

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US')

export function formatNumber(number: number): string {
  return NUMBER_FORMATTER.format(number)
}
