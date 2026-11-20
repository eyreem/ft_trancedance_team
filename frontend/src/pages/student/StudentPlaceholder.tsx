import { Card, EmptyState } from '../../components';
import { studentText } from '../../i18n/student';
import { useLanguage } from '../../i18n/useLanguage';
import StudentLayout from './StudentLayout';
import type { StudentPageProps, StudentSection } from './studentTypes';

type StudentPlaceholderProps = StudentPageProps & { section: Exclude<StudentSection, 'rooms'> };

export default function StudentPlaceholder(properties: StudentPlaceholderProps) {
  const { section, language: providedLanguage, onLanguageChange, onNavigate } = properties;
  const { language, setLanguage } = useLanguage(providedLanguage, onLanguageChange);
  const text = studentText[language];
  const titles = {
    bookings: text.bookings,
    notifications: text.notifications,
    activity: text.activity,
  };

  return (
    <StudentLayout
      activePage={section}
      language={language}
      onLanguageChange={setLanguage}
      onNavigate={onNavigate}
      unreadNotifications={properties.unreadNotifications}
      preview
    >
      <section className="student-placeholder">
        <Card>
          <EmptyState
            title={titles[section]}
            description={text.placeholderDescription}
            action={<i className="bi bi-grid-1x2" style={{ fontSize: 30 }} aria-hidden="true" />}
          />
        </Card>
      </section>
    </StudentLayout>
  );
}
