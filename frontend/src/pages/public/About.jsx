import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import SectionHeading from '../../components/ui/SectionHeading.jsx';
import Logo from '../../components/Logo.jsx';
import { FolderIcon, LightbulbIcon, SparklesIcon, UsersIcon } from '../../components/ui/Icons.jsx';

const PILLARS = [
  { title: 'Share Ideas', desc: 'Publish real problems and proposed solutions to get constructive feedback.' },
  { title: 'Connect Skills', desc: 'Find developers, designers, and researchers who complement your strengths.' },
  { title: 'Build Teams', desc: 'Organize roles, manage collaboration requests, and ship prototypes together.' },
  { title: 'Grow Portfolios', desc: 'Document every project, milestone, and contribution in a single showcase.' },
];

const VALUES = [
  { title: 'Ideas first', desc: 'Every problem worth solving deserves an open space to explore and validate.', Icon: LightbulbIcon },
  { title: 'Build together', desc: 'Multidisciplinary teams build stronger products than solo efforts.', Icon: UsersIcon },
  { title: 'Ship real work', desc: 'We focus on working prototypes, open repositories, and measurable outcomes.', Icon: FolderIcon },
  { title: 'Community driven', desc: 'Peer feedback, shared learnings, and hackathon collaboration power the network.', Icon: SparklesIcon },
];

export default function About() {
  return (
    <div>
      <PageHeader
        eyebrow="About IdeaLink"
        title="The open collaboration network for builders everywhere"
        description="IdeaLink brings together innovators, developers, designers, and researchers to turn ideas into working projects."
      />

      <section className="container-page py-14">
        <div className="grid gap-6 lg:grid-cols-3">
          <Card tone="dark" className="self-start lg:col-span-1">
            <Logo size="lg" to={null} tone="light" subtitle="Open Innovation &amp; Collaboration" />
            <p className="mt-5 text-xs font-bold uppercase tracking-widest text-blue-400">Our mission</p>
            <p className="mt-3 text-base font-semibold leading-relaxed text-white">
              Give everyone a clear path from spark to shipped project — by connecting ideas with
              the skills, teammates, and visibility they need.
            </p>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
            {PILLARS.map((p) => (
              <Card key={p.title}>
                <h2 className="text-base font-bold text-slate-900">{p.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{p.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-slate-200/70 bg-white py-14">
        <div className="container-page">
          <SectionHeading eyebrow="Principles" title="What powers IdeaLink" />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v) => (
              <Card key={v.title}>
                <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <v.Icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900">{v.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-500">{v.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
