import { CmsPageView } from '@/components/cms-page-view';
import { getServerInitialPage } from '@/lib/eshobe-server';

export default function AboutPage() {
  const initialPage = getServerInitialPage('about', 'fa');
  return <CmsPageView slug="about" initialBlocks={initialPage?.blocks ?? null} />;
}
