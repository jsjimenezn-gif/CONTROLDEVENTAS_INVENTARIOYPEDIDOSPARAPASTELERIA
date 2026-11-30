/** @type {import('tailwindcss').Config} */
const defaultTheme = require("tailwindcss/defaultTheme");
const colors = require("tailwindcss/colors");
const plugin = require("tailwindcss/plugin");

const brand = {
  50: "#fdf2f6",
  100: "#fce7ef",
  200: "#fbcfe0",
  300: "#f8a8c5",
  400: "#f2719f",
  500: "#e8477e",
  600: "#d42a62",
  700: "#b31d4e",
  800: "#941b43",
  900: "#7c1b3c",
};

// Grises definidos con variables CSS: en modo oscuro se invierten
// (ver index.css), así todas las pantallas cambian sin tocar cada una.
const PASOS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
function paletaVariable(nombre) {
  return Object.fromEntries(
    PASOS.map((p) => [p, `rgb(var(--${nombre}-${p}) / <alpha-value>)`])
  );
}

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
}

// En modo oscuro los fondos pastel (bg-red-50, etc.) se vuelven tintes
// translúcidos y los textos de color se aclaran para mantener el contraste.
const modoOscuroColores = plugin(({ addBase }) => {
  const paletas = {
    pink: colors.pink,
    brand,
    red: colors.red,
    green: colors.green,
    yellow: colors.yellow,
    amber: colors.amber,
    emerald: colors.emerald,
    sky: colors.sky,
    blue: colors.blue,
    purple: colors.purple,
  };
  const reglas = {};
  for (const [n, c] of Object.entries(paletas)) {
    const base = rgb(c[500]);
    reglas[
      `.dark .bg-${n}-50, .dark .bg-${n}-100, .dark .hover\\:bg-${n}-50:hover, .dark .from-${n}-50`
    ] = { backgroundColor: `rgb(${base} / 0.12)` };
    reglas[`.dark .border-${n}-200, .dark .border-${n}-300`] = {
      borderColor: `rgb(${base} / 0.35)`,
    };
    reglas[`.dark .text-${n}-600, .dark .hover\\:text-${n}-600:hover`] = {
      color: c[400],
    };
    reglas[
      `.dark .text-${n}-700, .dark .text-${n}-800, .dark .text-${n}-900, .dark .hover\\:text-${n}-700:hover`
    ] = { color: c[300] };
  }
  addBase(reglas);
});

module.exports = {
  darkMode: "class",
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", ...defaultTheme.fontFamily.sans],
        display: ["Nunito", ...defaultTheme.fontFamily.sans],
        script: ['"Dancing Script"', "cursive"],
      },
      colors: {
        brand,
        slate: paletaVariable("slate"),
        gray: paletaVariable("gray"),
      },
      borderColor: {
        DEFAULT: "rgb(var(--gray-200) / 1)",
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,24,40,.05), 0 1px 3px rgba(16,24,40,.06)",
      },
    },
  },
  plugins: [modoOscuroColores],
};
