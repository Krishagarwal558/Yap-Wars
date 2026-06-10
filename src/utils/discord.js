export function mention(userId) {
  return `<@${userId}>`;
}

export function percentage(part, total) {
  if (!total) return "0%";
  return `${Math.round((part / total) * 100)}%`;
}

export function truncate(value, max = 1024) {
  if (!value) return "None";
  if (value.length <= max) return value;
  return `${value.slice(0, max - 3)}...`;
}

export function relativeTimestamp(date) {
  return `<t:${Math.floor(date.getTime() / 1000)}:R>`;
}
