import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "misans-vf/lib/MiSans.min.css";

import App from "./App.tsx";
import { startAuthNavigation } from "./lib/auth/auth-navigation";
import { captureMeetingInvitation } from "./lib/meeting/pending-invitation";
import "./index.css";
import "./theme.css";

captureMeetingInvitation();
startAuthNavigation();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
