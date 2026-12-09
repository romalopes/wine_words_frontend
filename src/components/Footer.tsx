import { APP_VERSION } from "../constants/versions";
import { NewsletterSignup } from "./NewsletterSignup";

function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer__content">
        <p>&copy; {new Date().getFullYear()} Wine Words</p>
        <p className="site-footer__version">Version {APP_VERSION}</p>
      </div>
      <div className="site-footer__newsletter">
        <NewsletterSignup variant="footer" />
      </div>
    </footer>
  );
}

export default Footer;
