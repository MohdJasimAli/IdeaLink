import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import SectionHeading from '../../components/ui/SectionHeading.jsx';
import { buttonStyles } from '../../components/ui/Button.jsx';
import { SUPPORT_OPTIONS, IDEA_STAGES } from '../../utils/constants.js';

const IDEA_JOURNEY = [
  { title: 'Publish your idea', desc: 'Share the problem, solution, tech stack, and collaborator skills you need.' },
  { title: 'Gather feedback', desc: 'Receive likes, comments, and suggestions from fellow student builders.' },
  { title: 'Form your team', desc: 'Accept join requests or invite collaborators directly from the directory.' },
  { title: 'Launch a project', desc: 'Convert your idea into an active project workspace with milestones and roles.' },
  { title: 'Showcase & ship', desc: 'Link your GitHub repo and live demo to grow your portfolio.' },
];

const SKILLS_JOURNEY = [
  { title: 'Build your profile', desc: 'Highlight your college, course, technical skills, and GitHub/portfolio links.' },
  { title: 'Discover ideas & projects', desc: 'Filter by tech stack, development stage, and open collaboration roles.' },
  { title: 'Request or get invited', desc: 'Pitch your skills to project leads or accept direct team invitations.' },
  { title: 'Collaborate in workspaces', desc: 'Take on a defined team role and post progress updates together.' },
  { title: 'Earn recognition', desc: 'Every shipped project adds to your collaboration history.' },
];

export default function HowItWorks() {
  return (
    <div>
      <PageHeader
        eyebrow="How it works"
        title="Two paths. One collaborative workspace."
        description="Whether you bring an idea or technical skills, IdeaLink helps you connect and build."
      />

      <section className="container-page py-14">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <Badge variant="info">Path A · I have an idea</Badge>
            <h2 className="mt-3 text-2xl font-extrabold text-slate-900">From concept to team</h2>
            <ol className="mt-6 space-y-4">
              {IDEA_JOURNEY.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">
                    {i + 1}
                  </span>
                  <Card padded={false} className="flex-1 p-4">
                    <p className="text-sm font-bold text-slate-900">{s.title}</p>
                    <p className="mt-1 text-sm text-slate-500">{s.desc}</p>
                  </Card>
                </li>
              ))}
            </ol>
          </div>

          <div>
            <Badge variant="dark">Path B · I want to build</Badge>
            <h2 className="mt-3 text-2xl font-extrabold text-slate-900">From skills to shipped work</h2>
            <ol className="mt-6 space-y-4">
              {SKILLS_JOURNEY.map((s, i) => (
                <li key={s.title} className="flex gap-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">
                    {i + 1}
                  </span>
                  <Card padded={false} className="flex-1 p-4">
                    <p className="text-sm font-bold text-slate-900">{s.title}</p>
                    <p className="mt-1 text-sm text-slate-500">{s.desc}</p>
                  </Card>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200/70 bg-white py-14">
        <div className="container-page grid gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading align="left" eyebrow="Idea stages" title="Share at any stage" />
            <div className="mt-5 flex flex-wrap gap-2">
              {IDEA_STAGES.map((s) => (
                <Badge key={s.value} variant="info">{s.label}</Badge>
              ))}
            </div>
          </div>
          <div>
            <SectionHeading align="left" eyebrow="Support" title="Find the help you need" />
            <div className="mt-5 flex flex-wrap gap-2">
              {SUPPORT_OPTIONS.map((s) => (
                <Badge key={s} variant="default">{s}</Badge>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="container-page py-14 text-center">
        <h2 className="text-2xl font-extrabold text-slate-900">Ready to get started?</h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/ideas/submit" className={buttonStyles({ size: 'lg' })}>Publish an idea</Link>
          <Link to="/collaborators" className={buttonStyles({ variant: 'secondary', size: 'lg' })}>Find collaborators</Link>
        </div>
      </section>
    </div>
  );
}
