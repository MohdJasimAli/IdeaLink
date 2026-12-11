import { Link } from 'react-router-dom';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Alert from '../../components/ui/Alert.jsx';
import { buttonStyles } from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import useFetch from '../../hooks/useFetch.js';

export default function Team() {
  const { data: members, loading, error } = useFetch('/team');

  return (
    <div>
      <PageHeader
        eyebrow="Community organizers"
        title="People behind IdeaLink"
        description="Community leads, mentors, and coordinators supporting creators and builders."
      />

      <section className="container-page py-10">
        {error && <Alert variant="warning" title="Team roster is offline right now">{error}</Alert>}

        {loading ? (
          <LoadingState label="Loading team…" />
        ) : error ? null : (members ?? []).length === 0 ? (
          <EmptyState
            title="Discover community builders"
            description="Browse active collaborators, developers, and designers in our Collaborators directory."
            action={
              <div className="flex gap-3">
                <Link to="/collaborators" className={buttonStyles({ size: 'sm' })}>Find Collaborators</Link>
                <Link to="/how-it-works" className={buttonStyles({ variant: 'secondary', size: 'sm' })}>How it works</Link>
              </div>
            }
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {members.map((m) => (
              <Card key={m.id} className="text-center">
                <Avatar name={m.name} src={m.imageUrl} size="2xl" className="mx-auto" />
                <h2 className="mt-4 font-bold text-slate-900">{m.name}</h2>
                <p className="text-sm text-blue-600">{m.role}</p>
                {m.department && <p className="mt-0.5 text-xs text-slate-500">{m.department}</p>}
                <div className="mt-3 flex justify-center gap-3 text-sm">
                  {m.githubUrl && (
                    <a href={m.githubUrl} target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-blue-600">
                      GitHub
                    </a>
                  )}
                  {m.linkedinUrl && (
                    <a href={m.linkedinUrl} target="_blank" rel="noopener noreferrer" className="text-slate-500 hover:text-blue-600">
                      LinkedIn
                    </a>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
