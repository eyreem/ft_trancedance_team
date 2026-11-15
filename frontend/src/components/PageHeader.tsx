import type { ReactNode } from 'react';

type PageHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  titleAs?: 'h1' | 'h2' | 'h3';
};

export default function PageHeader(properties: PageHeaderProps) {
  const { title, description, actions, titleAs = 'h1' } = properties;

  const Heading = titleAs;

  return (
    <header className="mb-4">
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
        <div>
          <Heading>{title}</Heading>
          {description && <p className="text-secondary mb-0">{description}</p>}
        </div>
        {actions && <div className="d-flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
