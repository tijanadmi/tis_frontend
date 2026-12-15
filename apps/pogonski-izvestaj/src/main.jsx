import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AppProviders from "@tis/ui/AppProviders";
import App from "./App";
createRoot(document.getElementById("root")).render(<StrictMode><AppProviders showUtilities={false}><App /></AppProviders></StrictMode>);
