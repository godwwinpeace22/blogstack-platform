import type { ReactNode } from "react";
import "./blogstax.css";

/** Your site's own header, footer and fonts come from your root layout. */
export default function BlogLayout({ children }: { children: ReactNode }) {
  return <div className="blogstax">{children}</div>;
}
