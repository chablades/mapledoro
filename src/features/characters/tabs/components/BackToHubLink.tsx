import Link from "next/link";
import { CHARACTERS_COPY } from "../content";
import { BackLabel } from "./ArrowLabels";

/** The pill back to the Characters hub (/characters), in the same style as the other back pills
 *  in Characters (Import and Search's "Characters", a profile's "View Your Characters"). */
export default function BackToHubLink() {
  return (
    <Link
      href="/characters"
      className="tap-target-44 btn btn-pill"
      style={{
        // Its own box, so the label centres inside the pill's border wherever the pill sits. As a
        // plain inline link in a line with larger text, the label lined up with that taller line
        // instead and touched the pill's top edge.
        display: "inline-flex",
        alignItems: "center",
        textDecoration: "none",
        whiteSpace: "nowrap",
        flexShrink: 0,
      }}
    >
      <BackLabel>{CHARACTERS_COPY.characterHub.backToHubButton}</BackLabel>
    </Link>
  );
}
