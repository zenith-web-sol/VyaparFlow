import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { t } from '@/lib/i18n';

// Stands in for a module that is not built yet. It is driven by the item in
// lib/navigation.js; when the real page exists, delete `placeholder: true`.
export default function ComingSoonPage({ item }) {
  return (
    <>
      <PageHeader title={t(item.label)} />
      <EmptyState
        icon={item.icon}
        title={t('Not available yet')}
        description={t(item.description)}
      />
    </>
  );
}
