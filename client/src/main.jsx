import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { AuthProvider } from "./lib/auth.jsx";
import "./index.css";
import { startMonitoring } from "./lib/monitoring.js";
import { applyEarlyTheme } from "./lib/theme.js";

// Dark app pages shouldn't flash white while they load
applyEarlyTheme();
startMonitoring();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>
);
