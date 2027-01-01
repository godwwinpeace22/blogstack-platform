import { Suspense, type ReactNode } from "react";
import "./blogstax.css";

/**
 * Your site's own header, footer and fonts come from your root layout.
 * Suspense lets articles load on request while Cache Components is on.
 */
export default function BlogLayout({ children }: { children: ReactNode }) {
  return (
    <div className="blogstax">
      <Suspense>{children}</Suspense>
    </div>
  );
}
