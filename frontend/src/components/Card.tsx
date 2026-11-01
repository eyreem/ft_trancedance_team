import type { ComponentPropsWithoutRef, ReactNode } from 'react';

type CardProps = ComponentPropsWithoutRef<'div'> & { children: ReactNode };

export default function Card({ children, className = '', ...props }: CardProps) {
  return (
    <div {...props} className={`card ${className}`}>
      <div className="card-body">{children}</div>
    </div>
  );
}
