const sidebars = {
  tutorialSidebar: [
    // ── Public / Product ────────────────────────────────────────────────
    "intro",
    "getting-started",
    "features",
    "pricing",
    "faq",
    "support",
    "privacy",

    // ── Developer ────────────────────────────────────────────────────────
    {
      type: "category",
      label: "Developer",
      collapsed: false,
      items: [
        "api/quick-start",
        "authentication",
        "models",
      ],
    },

    // ── API Reference ────────────────────────────────────────────────────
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

    // ── Reference ────────────────────────────────────────────────────────
    {
      type: "category",
      label: "Reference",
      collapsed: false,
      items: [
        "reference/errors",
      ],
    },

    // ── Internal ─────────────────────────────────────────────────────────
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
        "internal/jbp-answering",
        "internal/litellm",
        "internal/qdrant",
        "internal/n8n",
        "internal/searxng",
      ],
    },
  ],
};
export default sidebars;
