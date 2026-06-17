import type { Config } from "tailwindcss";

// Mobile-first: tokens orientados a entornos ruidosos / en movimiento.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontSize: {
        // Texto base grande para legibilidad operativa.
        base: ["1.0625rem", { lineHeight: "1.6rem" }],
      },
      spacing: {
        // Altura mínima de objetivo táctil cómodo.
        touch: "3.5rem",
      },
      colors: {
        status: {
          pendiente: "#f59e0b",
          aceptado: "#3b82f6",
          completado: "#22c55e",
          escalado: "#ef4444",
          cancelado: "#6b7280",
        },
      },
    },
  },
  plugins: [],
};

export default config;
