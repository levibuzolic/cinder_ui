// Chromium positions Arial baselines differently on macOS and Linux.
// Only the large heading previews need separate reference images.
export function snapshotName(name: string) {
  if (process.platform === "darwin" && (
    name === "cards/typography-typography" ||
    name === "examples/typography-typography-article-heading-stack"
  )) {
    return `${name}-darwin.png`
  }
  return `${name}.png`
}
