/**
 * Websites that publish with BlogStax. They appear on the home page as soon as
 * the first one is here. Add a site only when its blog is live on BlogStax and
 * its owner has agreed to be shown.
 *
 * Put the logo in public/brand/customers as an SVG or a transparent PNG that
 * is readable on a dark background.
 *
 *   {
 *     name: "Example Bakery",
 *     blog: "https://example.com/blog",
 *     logo: "/brand/customers/example-bakery.svg",
 *     width: 320,
 *     height: 80,
 *   },
 */
export interface Customer {
  name: string;
  blog: string;
  logo: string;
  width: number;
  height: number;
}
export const CUSTOMERS: Customer[] = [];
