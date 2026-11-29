import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource/bricolage-grotesque/500.css";
import "@fontsource/bricolage-grotesque/700.css";
import "@fontsource/bricolage-grotesque/800.css";
// Label fonts, so the font picker can show each one
import "@fontsource/inter/800.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/oswald/700.css";
import "@fontsource/fredoka/700.css";
import "@fontsource/jetbrains-mono/800.css";
import { App } from "./App";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
