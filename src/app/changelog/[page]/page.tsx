import ChangelogList from "../ChangelogList";
import { CHANGELOG_PAGE_COUNT } from "../entries";

// Pages 2 onward; page 1 is /changelog. Anything else is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return Array.from({ length: CHANGELOG_PAGE_COUNT - 1 }, (_, i) => ({ page: String(i + 2) }));
}

export default async function ChangelogOlderPage({ params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  return <ChangelogList page={Number(page)} />;
}
