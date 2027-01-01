export function BrandLogo({ className = "w-44" }: { className?: string }) {
  return (
    <span className={`brand-logo inline-block max-w-full ${className}`}>
      <img
        className="brand-logo-light h-auto w-full"
        src="/brand/blogstax-horizontal-color.svg"
        alt="BlogStax"
        width={920}
        height={256}
      />
      <img
        className="brand-logo-dark h-auto w-full"
        src="/brand/blogstax-horizontal-on-dark.svg"
        alt="BlogStax"
        width={920}
        height={256}
      />
    </span>
  );
}
