export const CHART_ACCENT = "#DFFF00";
export const CHART_GRID = "rgb(63 63 70)";
export const CHART_AXIS = "rgb(161 161 170)";
export const CHART_POSITIVE = "#34d399";
export const CHART_NEGATIVE = "#fb7185";

export const NET_WORTH_COLORS = {
  portfolio: "#DFFF00",
  cash: "#34d399",
  realEstate: "#a78bfa",
} as const;

export const CATEGORY_COLORS: Record<string, string> = {
  equity_etf: "#DFFF00",
  etp_etc: "#fbbf24",
  bond_etf: "#38bdf8",
  crypto: "#a78bfa",
};

export const CATEGORY_LABEL_COLORS: Record<string, string> = {
  "Equity ETF": "#DFFF00",
  "ETP / ETC": "#fbbf24",
  "Bond ETF": "#38bdf8",
  Crypto: "#a78bfa",
};

export const chartTooltipCursor = { fill: "rgb(39 39 42 / 0.35)" };

export const chartTooltipWrapperStyle = {
  outline: "none",
  zIndex: 10,
};

/** Wrapper for custom tooltip content — avoid Recharts default white box */
export const chartTooltipContentStyle = {
  backgroundColor: "transparent",
  border: "none",
  padding: 0,
  boxShadow: "none",
};

export const chartTooltipStyle = {
  contentStyle: {
    backgroundColor: "rgb(24 24 27)",
    border: "1px solid rgb(63 63 70)",
    borderRadius: "0.5rem",
    color: "rgb(244 244 245)",
  },
  labelStyle: { color: "rgb(212 212 216)" },
  itemStyle: { color: "rgb(244 244 245)" },
};
