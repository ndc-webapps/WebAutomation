export function normalizeNavigationUrl(input = "") {
  const value = input.trim();

  if (!value) {
    throw new Error("Enter a website URL or search text.");
  }

  if (/^https?:\/\//i.test(value)) {
    return new URL(value).toString();
  }

  if (/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:[/?#].*)?$/i.test(value)) {
    return new URL(`http://${value}`).toString();
  }

  if (/^[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?(?:[/?#].*)?$/i.test(value)) {
    return new URL(`https://${value}`).toString();
  }

  return `https://www.google.com/search?q=${encodeURIComponent(value)}`;
}
