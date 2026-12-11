import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_NAME = 'IdeaLink';
const DEFAULT_DESCRIPTION =
  'IdeaLink connects innovators, developers, designers, and creators everywhere to share ideas, showcase projects, and build collaborative teams.';

const ROUTE_META = [
  { test: (path) => path === '/', title: 'Ideas & Collaboration Platform', description: DEFAULT_DESCRIPTION },
  { test: (path) => path === '/about', title: 'About IdeaLink', description: 'Learn how IdeaLink connects innovators, builders, and teams everywhere.' },
  { test: (path) => path === '/how-it-works', title: 'How It Works', description: 'See how ideas turn into active project teams on IdeaLink.' },
  { test: (path) => path === '/projects', title: 'Explore Projects', description: 'Discover software, hardware, and creative projects on IdeaLink.' },
  { test: (path) => path.startsWith('/projects/'), title: 'Project Details', description: 'Explore project stack, team roles, progress updates, and collaboration openings.' },
  { test: (path) => path === '/ideas', title: 'Explore Ideas', description: 'Discover innovative ideas and collaborate to build them.' },
  { test: (path) => path === '/ideas/submit', title: 'Publish an Idea', description: 'Share a problem, proposed solution, and required skills on IdeaLink.', private: true },
  { test: (path) => path === '/ideas/my', title: 'My Ideas', description: 'Manage your submitted ideas.', private: true },
  { test: (path) => path.startsWith('/ideas/edit/'), title: 'Edit Idea', description: 'Update your idea details on IdeaLink.', private: true },
  { test: (path) => path.startsWith('/ideas/'), title: 'Idea Details', description: 'Read the full problem statement, solution, and collaboration requirements.' },
  { test: (path) => path === '/community', title: 'Community', description: 'Discussions, project updates, questions, and hackathon teammate calls.' },
  { test: (path) => path === '/collaborators', title: 'Find Collaborators', description: 'Discover builders, designers, and engineers by skill and availability.' },
  { test: (path) => path === '/workspace', title: 'My Workspace', description: 'Manage your projects, teams, invitations, and collaboration requests.', private: true },
  { test: (path) => path === '/notifications', title: 'Notifications', description: 'Stay up to date with collaboration requests, replies, and activity.', private: true },
  { test: (path) => path === '/profile' || path.startsWith('/u/'), title: 'Profile', description: 'Creator portfolio, technical skills, projects, and achievements.' },
  { test: (path) => path === '/settings', title: 'Settings', description: 'Manage your IdeaLink profile, availability, and security settings.', private: true },
  { test: (path) => path === '/events', title: 'Events & Hackathons', description: 'Workshops, hackathons, and community innovation events on IdeaLink.' },
  { test: (path) => path.startsWith('/events/'), title: 'Event Details', description: 'View event details and register on IdeaLink.' },
  { test: (path) => path === '/team', title: 'Community Organizers', description: 'Meet active contributors and organizers on IdeaLink.' },
  { test: (path) => path === '/contact', title: 'Contact', description: 'Get in touch with the IdeaLink team.' },
  { test: (path) => path === '/join', title: 'Join IdeaLink', description: 'Create your builder profile and start collaborating.' },
  { test: (path) => path === '/login', title: 'Log In', description: 'Log in to your IdeaLink account.', private: true },
  { test: (path) => path === '/register', title: 'Create Account', description: 'Create your IdeaLink account.', private: true },
];

function setMeta(selector, attributes) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
    document.head.appendChild(element);
  }
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
}

function getRouteMeta(pathname) {
  const route = ROUTE_META.find((item) => item.test(pathname));
  if (route) return route;
  if (pathname.startsWith('/admin')) {
    return { title: 'Admin Console', description: 'Manage the IdeaLink platform.', private: true };
  }
  if (pathname === '/dashboard' || pathname === '/requests/my') {
    return { title: 'Dashboard', description: 'Your personalized IdeaLink workspace.', private: true };
  }
  return { title: 'Page Not Found', description: 'The page you requested could not be found.', private: true };
}

export default function Seo() {
  const { pathname } = useLocation();

  useEffect(() => {
    const route = getRouteMeta(pathname);
    const isPrivate = route.private || pathname.startsWith('/dashboard') || pathname.startsWith('/workspace') || pathname.startsWith('/requests') || pathname.startsWith('/admin');
    const fullTitle = pathname === '/' ? `${SITE_NAME} — ${route.title}` : `${route.title} | ${SITE_NAME}`;
    const canonicalUrl = `${window.location.origin}${pathname}`;

    document.title = fullTitle;
    document.documentElement.lang = 'en';

    setMeta('meta[name="description"]', { name: 'description', content: route.description });
    setMeta('meta[name="robots"]', { name: 'robots', content: isPrivate ? 'noindex, nofollow' : 'index, follow' });
    setMeta('meta[property="og:title"]', { property: 'og:title', content: fullTitle });
    setMeta('meta[property="og:description"]', { property: 'og:description', content: route.description });
    setMeta('meta[property="og:type"]', { property: 'og:type', content: 'website' });
    setMeta('meta[property="og:url"]', { property: 'og:url', content: canonicalUrl });
    setMeta('meta[property="og:site_name"]', { property: 'og:site_name', content: SITE_NAME });
    setMeta('meta[name="twitter:card"]', { name: 'twitter:card', content: 'summary' });
    setMeta('meta[name="twitter:title"]', { name: 'twitter:title', content: fullTitle });
    setMeta('meta[name="twitter:description"]', { name: 'twitter:description', content: route.description });
    setMeta('meta[name="twitter:url"]', { name: 'twitter:url', content: canonicalUrl });
    setMeta('link[rel="canonical"]', { rel: 'canonical', href: canonicalUrl });
  }, [pathname]);

  return null;
}
