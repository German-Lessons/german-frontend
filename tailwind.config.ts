import type { Config } from "tailwindcss";
export default {
  content: ["./{app,components,lib}/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#3C150C",
        wine: "#581609",
        clay: "#8C4022",
        sand: "#D9C8BA",
        cream: "#fff9f1",
        paper: "#f6ede4",
      },
      fontFamily: { sans: ["Inter Variable", "Arial", "sans-serif"] },
    },
  },
} satisfies Config;
