import { Link } from 'react-router';

type BrandProps = { href?: string };

export default function Brand(properties: BrandProps)
{
  const { href = '/' } = properties;
  const content = (
    <>
      <span aria-hidden="true">B</span>BookIt
    </>
  );

  if (href.startsWith('#')) {
    return (
      <a className="bookit-brand" href={href}>
        {content}
      </a>
    );
  }

  return (
    <Link className="bookit-brand" to={href}>
      {content}
    </Link>
  );
}
