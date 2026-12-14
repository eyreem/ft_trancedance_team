import { Button } from '../../../components/index';
import { adminLayoutText } from '../../../language/translations/admin/adminLayout';
import { locales } from '../../../language/languages';
import type { Language } from '../../../language/languages';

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
    <div className="admin-pagination d-flex flex-wrap align-items-center justify-content-between gap-3 px-3 px-md-4 py-3 border-top text-body-secondary small">
      <span>{showing}</span>
      {pages > 1 && (
        <nav className="d-flex align-items-center gap-1" aria-label={text.page}>
          <Button variant="link" className="px-3 py-0 text-decoration-none" aria-label={text.previous} disabled={disabled || page === 1} onClick={() => onChange(page - 1)}>
            <i className="bi bi-chevron-left" aria-hidden="true" />
            <span className="d-none d-sm-inline">{text.previous}</span>
          </Button>
          <span className="admin-pagination-page fw-bold text-center">
            <span className="visually-hidden">{text.page} </span>
            <span dir="ltr">{number.format(page)} / {number.format(pages)}</span>
          </span>
          <Button variant="link" className="px-3 py-0 text-decoration-none" aria-label={text.next} disabled={disabled || page >= pages} onClick={() => onChange(page + 1)}>
            <span className="d-none d-sm-inline">{text.next}</span>
            <i className="bi bi-chevron-right" aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  );
}
