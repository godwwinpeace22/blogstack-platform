/** Turn this off in your BlogStax project settings. */
export function Attribution({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p className="my-12 text-center text-xs text-muted-foreground">
      <a href="https://blogstax.dev" target="_blank" rel="noopener">
        Powered by BlogStax
      </a>
    </p>
  );
}
