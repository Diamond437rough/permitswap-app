import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { createChain, type Chain } from "./chain";
import "./styles.css";

// a bad env value should show up as a message, not a blank page
let chain: Chain | Error;
try {
  chain = createChain(import.meta.env);
} catch (e) {
  chain = e instanceof Error ? e : new Error(String(e));
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App chain={chain} />
  </StrictMode>,
);
