import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

export default function PublicLayout({ activeKey = '', mainId, children }) {
  return (
    <div className="page-shell">
      <Navbar activeKey={activeKey} />
      <main id={mainId} className="page-main">
        {children}
      </main>
      <Footer />
    </div>
  );
}

