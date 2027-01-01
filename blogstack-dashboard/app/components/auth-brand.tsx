import { BrandLogo } from "./brand-logo";

export function AuthBrand({ className = "" }: { className?: string }) {
  return (
    <a
      href={
        import.meta.env.VITE_SITE_URL ||
        "https://blogstax.dev"
      }
      aria-label="BlogStax home"
      className={`mx-auto block w-48 max-w-full rounded focus-visible:outline-2 focus-visible:outline-offset-4 ${className}`}
    >
      <BrandLogo className="w-full" />
    </a>
  );
}
