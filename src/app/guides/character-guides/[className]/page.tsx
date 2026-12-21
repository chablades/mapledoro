import { CLASSES } from "../classData";
import { CLASS_CONFIGS } from "../guide-data";
import ClassPage from "./ClassPage";

// Every class's page is built ahead of time. An address that is not a class still renders, on
// request, as the page's own "class not found" screen.
export function generateStaticParams() {
  return CLASSES.map((cls) => ({ className: cls.slug }));
}

// A server component, so the guide data stays on the server and only the requested class's
// guide is sent to the browser.
export default async function ClassGuidePage({ params }: { params: Promise<{ className: string }> }) {
  const { className } = await params;
  return <ClassPage slug={className} config={CLASS_CONFIGS[className]} />;
}
