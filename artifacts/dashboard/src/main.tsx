import { createRoot } from "react-dom/client";
import { Component, type ReactNode, type ErrorInfo } from "react";
import App from "./App";
import "./index.css";

// Show errors before React even mounts
window.addEventListener("error", (e) => {
  const root = document.getElementById("root");
  if (root && !root.firstChild) {
    root.innerHTML = `<div style="padding:32px;font-family:monospace;background:#0f0f0f;color:#ff5555;min-height:100vh">
      <h2 style="color:#ff8888;margin-bottom:16px">Script Error</h2>
      <pre style="white-space:pre-wrap;word-break:break-all;background:#1a0a0a;padding:16px;border-radius:8px;color:#ffaaaa">${e.message}\n\n${e.filename}:${e.lineno}\n\n${e.error?.stack ?? ""}</pre>
    </div>`;
  }
});

class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App crashed:", error, info);
  }

  render() {
    if (this.state.error) {
      const err = this.state.error as Error;
      return (
        <div style={{ padding: 32, fontFamily: "monospace", background: "#0f0f0f", color: "#ff5555", minHeight: "100vh" }}>
          <h2 style={{ color: "#ff8888", marginBottom: 16 }}>Runtime Error</h2>
          <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-all", background: "#1a0a0a", padding: 16, borderRadius: 8, color: "#ffaaaa" }}>
            {err.message}
            {"\n\n"}
            {err.stack}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
