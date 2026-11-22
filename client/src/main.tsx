import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import App from "./App.tsx";
import { startAuthNavigation } from "./lib/auth/auth-navigation";
import "./index.css";
import "./theme.css";

startAuthNavigation();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
