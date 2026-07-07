export const CHART_COLORS = {
  dark: {
    grid: "#2c2c2a",
    axis: "#383835",
    tick: "#898781",
    tooltipBg: "#1a1a19",
    tooltipBorder: "#2c2c2a",
    blue: "#3987e5",
    aqua: "#199e70",
    gold: "#c98500",
    red: "#e66767",
    violet: "#9085e9",
  },
  light: {
    grid: "#e1e0d9",
    axis: "#c3c2b7",
    tick: "#898781",
    tooltipBg: "#fcfcfb",
    tooltipBorder: "#e1e0d9",
    blue: "#2a78d6",
    aqua: "#1baf7a",
    gold: "#eda100",
    red: "#e34948",
    violet: "#4a3aa7",
  },
} as const;

export type ChartPalette = typeof CHART_COLORS.dark;
