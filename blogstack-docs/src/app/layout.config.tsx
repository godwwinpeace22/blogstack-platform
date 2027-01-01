import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { BrandLogo } from "../components/brand-logo";

export const baseOptions: BaseLayoutProps = {
  nav: {
    title: <BrandLogo />,
  },
  links: [
    {
      text: "Home",
      url: "https://blogstax.dev",
    },
    {
      text: "Dashboard",
      url: "https://app.blogstax.dev",
    },
  ],
};
