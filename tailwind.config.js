/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          burgundy: "#531D26",   // Tacit Padel
          green: "#004225",       // Coaching Academy
          navy: "#14203E",        // Player Academy
          grey: "#4A4A4A",        // Community Academy
          yellow: "#F6C749",      // Brand accent
          "off-white": "#F4F4F4", // Used instead of white
        },
      },
      fontFamily: {
        heading: ["Bank Gothic", "sans-serif"],
        body: [
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Text",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        serif: ["Big Caslon", "serif"],
      },
    },
  },
  plugins: [],
};
