import { CmsPageView } from '@/components/cms-page-view';
import { getServerInitialPage } from '@/lib/eshobe-server';

export default function ContactPage() {
  const initialPage = getServerInitialPage('contact', 'fa');
  return <CmsPageView slug="contact" initialBlocks={initialPage?.blocks ?? null} />;
}
