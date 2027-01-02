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
export const CUSTOMERS: Customer[] = [
  {
    name: "Red Rubies",
    blog: "https://redrubies.vercel.app/blog",
    logo: "/brand/customers/red-rubies.svg",
    width: 314,
    height: 78,
  },
  {
    name: "Boldlaunch",
    blog: "https://www.boldlaunchstudio.com/blog",
    logo: "/brand/boldlaunch-studio.png",
    width: 1690,
    height: 418,
  },
];

/**
 * What customers say, in their own words. Real quotes only, approved by the
 * customer. They appear under the logos on the home page.
 */
export interface Quote {
  text: string;
  name: string;
  blog: string;
}
export const QUOTES: Quote[] = [
  {
    text: "Our Journal sits inside our own store and looks like the rest of it. Customers can read about a piece and go straight to the shop.",
    name: "Red Rubies",
    blog: "https://redrubies.vercel.app/blog",
  },
];
