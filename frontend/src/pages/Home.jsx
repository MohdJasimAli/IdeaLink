import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import Badge from '../components/ui/Badge.jsx';
import Card from '../components/ui/Card.jsx';
import SectionHeading from '../components/ui/SectionHeading.jsx';
import { buttonStyles } from '../components/ui/Button.jsx';
import Avatar from '../components/ui/Avatar.jsx';
import useFetch from '../hooks/useFetch.js';
import { IDEA_CATEGORIES, IDEA_STAGES, PROJECT_STATUSES, labelFor } from '../utils/constants.js';
import { ArrowRightIcon, FolderIcon, LightbulbIcon, SparklesIcon, UsersIcon } from '../components/ui/Icons.jsx';

const PILLARS = [
  {
    icon: LightbulbIcon,
    title: 'Share & Validate Ideas',
    desc: 'Publish problem statements, solutions, and required skills to gather feedback and early co-builders.',
  },
  {
    icon: UsersIcon,
    title: 'Find Complementary Teammates',
    desc: 'Discover builders by technical skills, interests, and availability — and invite them directly.',
  },
  {
    icon: FolderIcon,
    title: 'Manage Project Teams',
    desc: 'Assign clear roles, review join requests, post progress milestones, and link GitHub & live demos.',
  },
  {
    icon: SparklesIcon,
    title: 'Build Your Portfolio',
    desc: 'Showcase completed projects, collaboration history, and achievements on your public profile.',
  },
];

export default function Home() {
  const { user } = useAuth();
  const { data: ideasData } = useFetch('/ideas', { sort: 'trending', limit: 3 });
  const { data: projectsData } = useFetch('/projects', { limit: 3 });
  const { data: eventsData } = useFetch('/events', { limit: 3 });
  const { data: announcementsData } = useFetch('/announcements', { limit: 4 });

  const ideas = ideasData?.items ?? [];
  const projects = (projectsData?.items ?? []).slice(0, 3);
  const upcoming = (Array.isArray(eventsData) ? eventsData : [])
    .filter((e) => new Date(e.startsAt) >= new Date())
    .slice(0, 3);
  const announcements = Array.isArray(announcementsData) ? announcementsData : [];

  return (
    <div>
      {/* Hero */}
      <section className="border-b border-slate-200/80 bg-white" aria-labelledby="home-title">
        <div className="container-page py-16 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="info" className="mb-5">
              Open Innovation &amp; Collaboration Platform
            </Badge>
            <h1 id="home-title" className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Turn great ideas into <span className="text-blue-600">working projects</span> together
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              IdeaLink is open to everyone — developers, designers, students, makers, and founders — to share
              ideas, showcase builds, find teammates, and collaborate from concept to launch.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {user ? (
                <>
                  <Link to="/dashboard" className={buttonStyles({ size: 'lg' })}>
                    Go to Dashboard
                    <ArrowRightIcon className="size-4" />
                  </Link>
                  <Link to="/ideas/submit" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
                    Publish an Idea
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/register" className={buttonStyles({ size: 'lg' })}>
                    Start Collaborating
                    <ArrowRightIcon className="size-4" />
                  </Link>
                  <Link to="/projects" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
                    Explore Projects
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Announcements */}
      {announcements.length > 0 && (
        <section className="border-b border-slate-200/70 bg-blue-50/40 py-10" aria-labelledby="home-announcements">
          <div className="container-page">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Notice Board</p>
                <h2 id="home-announcements" className="mt-1 text-xl font-extrabold text-slate-900">
                  Latest announcements
                </h2>
              </div>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {announcements.map((a) => (
                <Card key={a.id} className={a.isPinned ? 'ring-blue-300 bg-white' : 'bg-white'}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {a.isPinned && <Badge variant="info">Pinned</Badge>}
                      <h3 className="text-base font-bold text-slate-900">{a.title}</h3>
                    </div>
                    <time
                      dateTime={a.publishedAt || a.createdAt}
                      className="text-xs text-slate-400"
                    >
                      {new Date(a.publishedAt || a.createdAt).toLocaleDateString()}
                    </time>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">{a.body}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Core pillars */}
      <section className="container-page py-14 sm:py-16">
        <SectionHeading
          eyebrow="Platform workflow"
          title="Everything you need to go from idea to shipped product"
          description="Built for creators, hackathon squads, indie builders, and collaborative teams."
        />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <div className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{item.desc}</p>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Trending Ideas */}
      {ideas.length > 0 && (
        <section className="border-y border-slate-200/70 bg-white py-14">
          <div className="container-page">
            <div className="flex items-end justify-between gap-4">
              <SectionHeading align="left" eyebrow="Ideas Hub" title="Trending ideas" />
              <Link to="/ideas" className="shrink-0 text-sm font-semibold text-blue-600 hover:underline">
                Explore all →
              </Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {ideas.map((idea) => (
                <Card key={idea.id} interactive as={Link} to={`/ideas/${idea.id}`} className="flex flex-col">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="info">{labelFor(IDEA_CATEGORIES, idea.category)}</Badge>
                    <Badge variant="default">{labelFor(IDEA_STAGES, idea.currentStage)}</Badge>
                  </div>
                  <h3 className="mt-3 text-base font-bold text-slate-900">{idea.title}</h3>
                  <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-slate-500">{idea.problemStatement}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span className="flex items-center gap-2">
                      <Avatar name={idea.submitter?.name} src={idea.submitter?.avatarUrl} size="xs" />
                      <span>{idea.submitter?.name}</span>
                    </span>
                    <span>{idea.likeCount ?? 0} likes</span>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Active Projects */}
      {projects.length > 0 && (
        <section className="container-page py-14">
          <div className="flex items-end justify-between gap-4">
            <SectionHeading align="left" eyebrow="Projects Hub" title="Active community projects" />
            <Link to="/projects" className="shrink-0 text-sm font-semibold text-blue-600 hover:underline">
              View all →
            </Link>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <Card key={p.id} interactive as={Link} to={`/projects/${p.id}`} className="flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <Badge status={p.status}>{labelFor(PROJECT_STATUSES, p.status)}</Badge>
                  {p.openToCollaboration !== false && (
                    <Badge variant="success" dot>Open</Badge>
                  )}
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{p.name}</h3>
                <p className="mt-1.5 line-clamp-3 flex-1 text-sm text-slate-500">{p.description}</p>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(p.technologies ?? []).slice(0, 4).map((t) => (
                    <span key={t} className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      {t}
                    </span>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Upcoming Events */}
      {upcoming.length > 0 && (
        <section className="border-t border-slate-200/70 bg-white py-14">
          <div className="container-page">
            <div className="flex items-end justify-between gap-4">
              <SectionHeading align="left" eyebrow="Calendar" title="Upcoming hackathons & events" />
              <Link to="/events" className="shrink-0 text-sm font-semibold text-blue-600 hover:underline">
                All events →
              </Link>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.map((e) => {
                const d = new Date(e.startsAt);
                return (
                  <Card key={e.id} interactive as={Link} to={`/events/${e.slug}`} className="flex gap-4">
                    <div className="flex h-fit w-14 shrink-0 flex-col items-center rounded-xl bg-blue-600 py-2 text-white">
                      <span className="text-lg font-extrabold leading-none">{d.getDate().toString().padStart(2, '0')}</span>
                      <span className="text-[10px] font-bold uppercase">{d.toLocaleString('en', { month: 'short' })}</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900">{e.title}</h3>
                      <p className="mt-1 line-clamp-2 text-sm text-slate-500">{e.description}</p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="container-page py-14">
        <Card tone="dark" className="text-center sm:p-10">
          <h2 className="text-2xl font-bold text-white sm:text-3xl">Ready to build something great?</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-300">
            Publish your next idea, discover collaborators across technical stacks, and ship real projects with a dedicated team.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={user ? '/ideas/submit' : '/register'} className={buttonStyles({ size: 'lg' })}>
              {user ? 'Publish an Idea' : 'Create Free Account'}
            </Link>
            <Link to="/collaborators" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>
              Find Collaborators
            </Link>
          </div>
        </Card>
      </section>
    </div>
  );
}
