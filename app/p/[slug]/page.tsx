import { CmsPageView } from '@/components/cms-page-view';
import { getServerInitialPage } from '@/lib/eshobe-server';

export default async function DynamicCmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const initialPage = getServerInitialPage(decoded, 'fa');
  return <CmsPageView slug={decoded} initialBlocks={initialPage?.blocks ?? null} />;
}
