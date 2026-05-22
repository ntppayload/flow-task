import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { MantineProvider, createTheme } from "@mantine/core";
import "@mantine/core/styles.css";
import "./index.css";
import App from "./App";

const theme = createTheme({
  primaryColor: "teal",
  defaultRadius: "lg",
  fontFamily: "'Manrope', 'IBM Plex Sans', 'Segoe UI', sans-serif",
  headings: {
    fontFamily: "'Unbounded', 'Manrope', 'Segoe UI', sans-serif",
    fontWeight: "700",
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <MantineProvider theme={theme}>
      <App />
    </MantineProvider>
  </StrictMode>,
);
