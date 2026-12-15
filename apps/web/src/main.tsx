import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app/App";
import { AppVersionProvider } from "./lib/appVersion";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppVersionProvider>
      <App />
    </AppVersionProvider>
  </React.StrictMode>
);
