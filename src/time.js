const bangkokDateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Bangkok",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function bangkokDate(date = new Date()) {
  const parts = Object.fromEntries(
    bangkokDateFormatter.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function bangkokMonth(date = new Date()) {
  return bangkokDate(date).slice(0, 7);
}
