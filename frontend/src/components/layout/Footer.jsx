import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import { useEventHub } from '../../context/EventHubContext.jsx';
import BrandMark from '../common/BrandMark.jsx';
import Icon from '../common/Icon.jsx';

export default function Footer() {
  const { isAuthenticated } = useEventHub();
  const gatedHref = (target) => (isAuthenticated ? target : `${ROUTES.auth}?next=${encodeURIComponent(target)}`);

  return (
    <footer className="footer">
      <div className="container footer-shell">
        <div className="footer-masthead">
          <div className="footer-masthead-copy">
            <p className="footer-eyebrow">Debre Birhan University · Official Campus Platform</p>
            <h2 className="footer-display-title">Where Campus Culture, Research &amp; Innovation Meet.</h2>
          </div>
          <div className="footer-masthead-actions">
            <Link to={ROUTES.events} className="btn btn-gold btn-lg">
              <span>Explore Events</span>
              <Icon name="ArrowRight" size={16} />
            </Link>
            <Link to={ROUTES.register} className="btn btn-outline btn-lg">
              Create Account
            </Link>
          </div>
        </div>

        <div className="footer-grid">
          <div>
            <BrandMark extraClass="footer-brand" />
            <p className="footer-lead">
              The official campus event discovery, QR ticketing, digital certification, and student organization platform for Debre Birhan University.
            </p>
            <div className="footer-contact">
              <span>Debre Birhan University, North Shewa, Ethiopia</span>
              <span>events@dbu.edu.et · +251 11 681 5440</span>
            </div>
          </div>

          <div>
            <h3 className="footer-heading">For Students</h3>
            <ul className="footer-links">
              <li>
                <Link to={ROUTES.events}>Explore Events</Link>
              </li>
              <li>
                <Link to={gatedHref(ROUTES.student)}>Student Dashboard</Link>
              </li>
              <li>
                <Link to={gatedHref(ROUTES.tickets)}>My QR Tickets</Link>
              </li>
              <li>
                <Link to={gatedHref(ROUTES.certificates)}>Certificates</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer-heading">For Organizers</h3>
            <ul className="footer-links">
              <li>
                <Link to={gatedHref(ROUTES.organizer)}>Organizer Dashboard</Link>
              </li>
              <li>
                <Link to={gatedHref(ROUTES.createEvent)}>Create Event</Link>
              </li>
              <li>
                <Link to={gatedHref(ROUTES.scanner)}>QR Ticket Scanner</Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="footer-heading">Platform</h3>
            <ul className="footer-links">
              <li>
                <Link to={ROUTES.auth}>Sign In</Link>
              </li>
              <li>
                <Link to={ROUTES.register}>Create Account</Link>
              </li>
              <li>
                <Link to={`${ROUTES.home}#faq`}>Campus FAQ</Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© 2026 UniConnect DBU · Debre Birhan University</p>
          <p>Debre Birhan, Ethiopia</p>
        </div>

        <div className="footer-giant-brand">
          <a
            href="#top"
            className="brand-giant-wordmark"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="Back to top — EventHub DBU"
          >
            EventHub <span>DBU</span>
          </a>
        </div>
      </div>
    </footer>
  );
}

