import { CLASS_CONFIGS } from "../guide-data";
import ClassPage from "./ClassPage";

// A server component, so the guide data stays on the server and only the requested class's
// guide is sent to the browser.
export default async function ClassGuidePage({ params }: { params: Promise<{ className: string }> }) {
  const { className } = await params;
  return <ClassPage slug={className} config={CLASS_CONFIGS[className]} />;
}
