import { CHARACTERS_COPY } from "../content";
import BackToHubLink from "../components/BackToHubLink";
import type { SearchPaneActions } from "../paneModels";
import { subtitleStyle, titleStyle } from "../components/uiStyles";

interface IntroModeScreenProps {
  actions: SearchPaneActions;
}

export default function FirstTimeSetupScreen({ actions }: IntroModeScreenProps) {

  return (
    <>
      <div style={{ marginBottom: "1rem" }}>
        <div style={{ marginBottom: "0.65rem" }}>
          <BackToHubLink />
        </div>
        <h1 style={titleStyle}>{CHARACTERS_COPY.firstTimeSetup.title}</h1>
        <p style={subtitleStyle}>{CHARACTERS_COPY.firstTimeSetup.subtitle}</p>
      </div>
      <div style={{ display: "grid", gap: "0.75rem" }}>
        <button
          type="button"
          onClick={() => actions.runTransitionToMode("search")}
          className="btn btn-primary"
          style={{
            padding: "0.9rem 1rem",
            borderRadius: "12px",
            fontSize: "0.95rem",
            textAlign: "left",
          }}
        >
          {CHARACTERS_COPY.firstTimeSetup.searchButton}
        </button>
        <button
          type="button"
          onClick={() => {
            actions.runTransitionToMode("import");
          }}
          className="btn"
          style={{
            padding: "0.9rem 1rem",
            borderRadius: "12px",
            fontWeight: 800,
            fontSize: "0.95rem",
            textAlign: "left",
          }}
        >
          {CHARACTERS_COPY.firstTimeSetup.importButton}
        </button>
      </div>
    </>
  );
}
