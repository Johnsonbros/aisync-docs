const sidebars = {
  tutorialSidebar: [
    "intro",
    "getting-started",
    "features",
    "pricing",
    "faq",
    "support",
    "privacy",
    {
      type: "category",
      label: "API Reference",
      collapsed: false,
      items: [
        "api/api-reference",
        "api/ai-gateway-api",
        "api/openclaw-gateway",
        "api/whisper-api",
      ],
    },
    {
      type: "category",
      label: "Internal",
      collapsed: true,
      items: [
        "internal/server-overview",
        "internal/ai-routing-stack",
        "internal/agent-system",
        "internal/infrastructure",
        "internal/wolf-trader",
        "internal/skillforge",
        "internal/embedding-providers",
      ],
    },
  ],
};
export default sidebars;
