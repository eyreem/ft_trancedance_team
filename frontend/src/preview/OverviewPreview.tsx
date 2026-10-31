import { useEffect, useState } from 'react';
import { AppLayout, Avatar, Button, Icon } from '../components';
import { overviewText, type OverviewLanguage } from '../i18n/overview';
import Overview from '../pages/admin/Overview';
import { layoutText } from './layoutText';
import { getOverviewPreviewData } from './overviewData';

export default function OverviewPreview() {
  const [language, setLanguage] = useState<OverviewLanguage>('en');
  const direction = language === 'ar' ? 'rtl' : 'ltr';
  const text = layoutText[language];

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [language, direction]);

  return (
    <AppLayout
      navigation={[
        { label: text.overview, href: '#overview', icon: <Icon name="overview" />, mobile: true },
      ]}
      activeHref="#overview"
      direction={direction}
      breadcrumb={`${text.workspace} / ${text.overview}`}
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
          <div
            className="language-switch"
            role="group"
            aria-label={overviewText[language].language}
          >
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
      <Overview language={language} data={getOverviewPreviewData(language)} preview />
      <p className="small mt-3 mb-0">
        <a href="?preview=components">{overviewText[language].components}</a>
      </p>
    </AppLayout>
  );
}
