import { Link } from 'react-router-dom';
import { BRAND_LOGO_SRC, ROUTES } from '../../config/routes.js';

export default function BrandMark({ extraClass = '' }) {
  const cls = ['brand-wordmark', extraClass].filter(Boolean).join(' ');
  return (
    <Link to={ROUTES.home} className={cls} aria-label="UniConnect DBU — Debre Birhan University Home">
      <img
        src={BRAND_LOGO_SRC}
        alt="Debre Birhan University crest"
        className="brand-logo-img"
        referrerPolicy="no-referrer"
      />
      <span className="brand-wordmark-text">
        UniConnect <span>DBU</span>
      </span>
    </Link>
  );
}

