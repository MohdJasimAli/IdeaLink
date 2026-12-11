import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import { buttonStyles } from '../../components/ui/Button.jsx';

const ROLES = [
  { title: 'Idea Creator', desc: 'Share problems worth solving, validate concepts, and recruit teammates to build your MVP.' },
  { title: 'Project Builder', desc: 'Join ongoing software, hardware, or creative projects as a developer, designer, or researcher.' },
  { title: 'Hackathon Teammate', desc: 'Mark yourself hackathon-ready and connect with squads preparing for competitions.' },
];

export default function Join() {
  return (
    <div>
      <PageHeader
        eyebrow="Join IdeaLink"
        title="Build with people who ship"
        description="Create your IdeaLink profile in under two minutes to share ideas, join teams, and grow your portfolio."
      />

      <section className="container-page py-14">
        <div className="grid gap-5 lg:grid-cols-3">
          {ROLES.map((r) => (
            <Card key={r.title}>
              <h2 className="text-lg font-bold text-slate-900">{r.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-500">{r.desc}</p>
            </Card>
          ))}
        </div>

        <Card tone="dark" className="mt-10 flex flex-wrap items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-bold text-white">Ready to join?</h2>
            <p className="mt-1 text-sm text-slate-300">
              Set up your skills, showcase your GitHub/portfolio, and start collaborating right away.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/register" className={buttonStyles()}>Create account</Link>
            <Link to="/login" className={buttonStyles({ variant: 'secondary' })}>Sign in</Link>
          </div>
        </Card>
      </section>
    </div>
  );
}
