import { adminLayoutText } from '../../../i18n/admin/adminLayout';
import { locales } from '../../../i18n/languages';
import type { Language } from '../../../i18n/languages';

type PaginationProps = {
  language: Language;
  page: number;
  pageSize: number;
  total: number;
  disabled?: boolean;
  onChange: (page: number) => void;
};

export default function Pagination({ language, page, pageSize, total, disabled = false, onChange }: PaginationProps) {
  const text = adminLayoutText[language];
  const number = new Intl.NumberFormat(locales[language]);
  const pages = Math.max(1, Math.ceil(total / pageSize), page);
  const showing = text.showing
    .replace('{from}', number.format(total === 0 ? 0 : (page - 1) * pageSize + 1))
    .replace('{to}', number.format(Math.min(page * pageSize, total)))
    .replace('{count}', number.format(total));

  return (
    <div className="admin-pagination">
      <span>{showing}</span>
      {pages > 1 && (
        <nav aria-label={text.page}>
          <button type="button" disabled={disabled || page === 1} onClick={() => onChange(page - 1)}>
            <i className="bi bi-chevron-left" aria-hidden="true" />
            <span>{text.previous}</span>
          </button>
          <span className="admin-pagination-page">
            <span className="visually-hidden">{text.page} </span>
            <span dir="ltr">{number.format(page)} / {number.format(pages)}</span>
          </span>
          <button type="button" disabled={disabled || page >= pages} onClick={() => onChange(page + 1)}>
            <span>{text.next}</span>
            <i className="bi bi-chevron-right" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
