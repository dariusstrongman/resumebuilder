import { ATSFriendlyError } from "./friendly-error";
import { StrictMode, Component, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app";
import { SupabaseResumeStore } from "./supabase-store";
import "./style.css";
import "./looks.css";

class Boundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: "" };
  static getDerivedStateFromError(error: Error) {
    return { error: ATSFriendlyError(error, "builder") };
  }
  render() {
    return this.state.error ? (
      <main className="startup">
        <h1>Unable to display the builder</h1>
        <p role="alert">{this.state.error}</p>
        <button type="button" onClick={() => location.reload()}>
          Reload builder
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
// Inject persistence once, outside all UI components. Phase B can supply a ResumeStore implementation here.
document.documentElement.setAttribute("data-app-ready", "");
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Boundary>
      <App store={new SupabaseResumeStore()} />
    </Boundary>
  </StrictMode>,
);
