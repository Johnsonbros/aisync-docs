import {themes as prismThemes} from "prism-react-renderer";

const config = {
  title: "AiSync Documentation",
  tagline: "Your AI, Your Way",
  favicon: "img/favicon.ico",
  url: "https://docs.aisyncservices.com",
  baseUrl: "/",
  onBrokenLinks: "warn",
  i18n: { defaultLocale: "en", locales: ["en"] },
  presets: [
    [
      "classic",
      {
        docs: { sidebarPath: "./sidebars.js", routeBasePath: "/" },
        blog: false,
        theme: { customCss: "./src/css/custom.css" },
      },
    ],
  ],
  themeConfig: {
    colorMode: { respectPrefersColorScheme: true },
    navbar: {
      title: "AiSync",
      items: [
        { type: "docSidebar", sidebarId: "tutorialSidebar", position: "left", label: "Docs" },
        { to: "/api/quick-start", label: "API", position: "left" },
        { to: "/faq", label: "FAQ", position: "left" },
      ],
    },
    footer: {
      style: "dark",
      links: [
        {
          title: "Documentation",
          items: [
            { label: "Getting Started", to: "/getting-started" },
            { label: "Features", to: "/features" },
            { label: "Pricing", to: "/pricing" },
          ],
        },
        {
          title: "API",
          items: [
            { label: "Quick Start", to: "/api/quick-start" },
            { label: "Authentication", to: "/authentication" },
            { label: "Models", to: "/models" },
            { label: "Error Reference", to: "/reference/errors" },
          ],
        },
        {
          title: "Support",
          items: [
            { label: "Contact Support", to: "/support" },
            { label: "FAQ", to: "/faq" },
            { label: "Privacy Policy", to: "/privacy" },
          ],
        },
        {
          title: "Contact",
          items: [
            { label: "Email: sales@aisyncservices.com", href: "mailto:sales@aisyncservices.com" },
            { label: "Phone: (857) 754-6617", href: "tel:+18577546617" },
            { label: "Website", href: "https://aisyncservices.com" },
          ],
        },
      ],
      copyright: "Copyright © " + new Date().getFullYear() + " AiSync Services. All rights reserved.",
    },
    prism: { theme: prismThemes.github, darkTheme: prismThemes.dracula },
  },
};

export default config;
