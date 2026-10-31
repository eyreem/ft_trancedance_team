import { useEffect, useState } from 'react';
import {
  AppLayout,
  Avatar,
  Button,
  Card,
  EmptyState,
  Icon,
  PageHeader,
  type NavigationItem,
} from '../components';
import CombinedExample from './CombinedExample';
import { layoutText, type PreviewLanguage } from './layoutText';
import WorkspaceTools from './WorkspaceTools';

export default function LayoutPreview({ combined = false }: { combined?: boolean }) {
  const [language, setLanguage] = useState<PreviewLanguage>('en');
  const [activeHref, setActiveHref] = useState('#overview');
  const direction = language === 'ar' ? 'rtl' : 'ltr';
  const text = layoutText[language];
  const navigation: NavigationItem[] = [
    { label: text.overview, href: '#overview', icon: <Icon name="overview" />, mobile: true },
    { label: text.users, href: '#users', icon: <Icon name="people" />, mobile: true, badge: 3 },
    { label: text.rooms, href: '#rooms', icon: <Icon name="rooms" /> },
    { label: text.reports, href: '#reports', icon: <Icon name="reports" />, mobile: true },
    { label: text.files, href: '#files', icon: <Icon name="file" />, group: 'tools', mobile: true },
  ];
  const selectedLabel = navigation.find((item) => item.href === activeHref)?.label ?? text.overview;

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [language, direction]);

  function selectSection(href: string) {
    setActiveHref(href);
    if (combined) {
      requestAnimationFrame(() => {
        document
          .getElementById(href.slice(1))
          ?.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    }
  }

  return (
    <AppLayout
      navigation={navigation}
      activeHref={activeHref}
      onSelect={selectSection}
      direction={direction}
      breadcrumb={`${text.workspace} / ${selectedLabel}`}
      labels={{
        skip: text.skip,
        menu: text.menu,
        workspace: text.workspace,
        tools: text.tools,
        timezone: text.timezone,
        footer: text.footer,
        more: text.more,
        connection: text.connection,
      }}
      headerActions={
        <>
          <div className="language-switch" role="group" aria-label="Language">
            {(['en', 'fr', 'ar'] as const).map((value) => (
              <Button
                key={value}
                variant="secondary"
                lang={value}
                aria-pressed={language === value}
                onClick={() => setLanguage(value)}
              >
                {value.toUpperCase()}
              </Button>
            ))}
          </div>
          <div className="header-account">
            <Avatar name="Meryem L." size={32} />
            <span>{text.admin}</span>
          </div>
        </>
      }
    >
      {combined ? (
        <>
          <section id="overview" className="mb-4">
            <PageHeader title={text.title} description={text.description} />
            <Card>
              <p className="mb-0">Users, reports and files share the same layout and components.</p>
            </Card>
          </section>
          <section id="users" className="mb-4">
            <h2>{text.users}</h2>
            <CombinedExample />
          </section>
          <section id="rooms" className="mb-4">
            <h2>{text.rooms}</h2>
            <Card>
              <EmptyState
                title="No rooms in this preview"
                description="This example focuses on the shared components."
              />
            </Card>
          </section>
          <WorkspaceTools />
        </>
      ) : (
        <>
          <PageHeader title={selectedLabel} description={text.description} />
          <Card>
            <p lang="en">Try the navigation, language controls and mobile menu.</p>
            <p lang="fr">Essayez la navigation et les langues.</p>
            <p lang="ar" dir="rtl" className="mb-0">
              جرّب القائمة واللغات على أحجام مختلفة.
            </p>
          </Card>
        </>
      )}
    </AppLayout>
  );
}
