import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';

const DISCOVER = [
  { to: '/ideas', label: 'Explore Ideas' },
  { to: '/projects', label: 'Explore Projects' },
  { to: '/collaborators', label: 'Find Collaborators' },
  { to: '/community', label: 'Community Feed' },
];

const PLATFORM = [
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/events', label: 'Events & Hackathons' },
  { to: '/about', label: 'About IdeaLink' },
  { to: '/contact', label: 'Contact' },
];

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300" aria-label="Site footer">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo tone="light" subtitle="Open Innovation &amp; Collaboration" />
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
            IdeaLink connects creators, developers, designers, and innovators everywhere to share
            bold ideas, form balanced teams, showcase working projects, and build together.
          </p>
        </div>
        <FooterColumn title="Discover" links={DISCOVER} />
        <FooterColumn title="Platform" links={PLATFORM} />
      </div>
      <div className="border-t border-white/10">
        <div className="safe-bottom container-page flex flex-col items-center justify-between gap-2 py-5 text-center text-xs text-slate-400 sm:flex-row sm:text-left">
          <p>© {new Date().getFullYear()} IdeaLink. Built for innovators and collaborators everywhere.</p>
          <p>Ideas · Teams · Projects · Community</p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }) {
  return (
    <nav aria-label={title}>
      <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">{title}</h2>
      <ul className="mt-4 space-y-2.5">
        {links.map((link) => (
          <li key={link.to}>
            <Link to={link.to} className="inline-flex min-h-8 items-center text-sm text-slate-300 transition hover:text-white">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
