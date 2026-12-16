import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Brand Palette extracted from Wednesday Practilonga hosted by Ta.Tango
        tango: {
          teal: "#9b193d",
          "teal-light": "#c02a4f",
          "teal-dark": "#66132b",
          rose: "#b3264c",
          "rose-dark": "#D63342",
          orange: "#F77F38",
          amber: "#F4B93B",
          ivory: "#fbf9f6",
          obsidian: "#1d161a",
          surface: "#2c2227",
          ink: "#1E2424",
        },
      },
      backgroundImage: {
        "tango-ribbon":
          "linear-gradient(135deg, #0D7A72 0%, #F77F38 55%, #F24B59 100%)",
        "tango-pass":
          "linear-gradient(145deg, #074E49 0%, #0D7A72 58%, #165B56 100%)",
        "tango-warm":
          "linear-gradient(135deg, #F24B59 0%, #F77F38 60%, #F4B93B 100%)",
      },
      boxShadow: {
        "tango-soft": "0 10px 30px -10px rgba(13, 122, 114, 0.20)",
        "tango-glow": "0 8px 24px -6px rgba(242, 75, 89, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
