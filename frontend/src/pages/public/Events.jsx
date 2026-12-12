import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Badge from '../../components/ui/Badge.jsx';
import EmptyState from '../../components/ui/EmptyState.jsx';
import { LoadingState } from '../../components/ui/Spinner.jsx';
import Alert from '../../components/ui/Alert.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Field from '../../components/ui/Field.jsx';
import Input from '../../components/ui/Input.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import { PlusIcon } from '../../components/ui/Icons.jsx';
import useFetch from '../../hooks/useFetch.js';
import client from '../../api/client.js';
import { normalizeUrl } from '../../utils/url.js';

const EMPTY_FORM = {
  title: '',
  venue: '',
  startsAt: '',
  endsAt: '',
  maxSeats: '',
  imageUrl: '',
  description: '',
};

function fmt(dateStr) {
  const d = new Date(dateStr);
  return {
    day: d.getDate().toString().padStart(2, '0'),
    month: d.toLocaleString('en', { month: 'short' }),
    time: d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit' }),
    full: d.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
  };
}

export default function Events() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: events, loading, error, refetch } = useFetch('/events');
  const [myEvents, setMyEvents] = useState([]);
  const [hostOpen, setHostOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [notice, setNotice] = useState('');

  const loadMine = useCallback(() => {
    if (!user) {
      setMyEvents([]);
      return;
    }
    client
      .get('/events/mine')
      .then((res) => setMyEvents(res.data.data ?? []))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  function openHostModal() {
    if (!user) {
      navigate('/login', { state: { from: '/events' } });
      return;
    }
    setSubmitError('');
    setHostOpen(true);
  }

  async function submitHostRequest(e) {
    e.preventDefault();
    setSubmitError('');
    if (form.title.trim().length < 3) return setSubmitError('Event title must be at least 3 characters.');
    if (form.description.trim().length < 10) return setSubmitError('Description must be at least 10 characters.');
    if (!form.startsAt) return setSubmitError('Please choose a start date and time.');
    if (form.endsAt && new Date(form.endsAt) < new Date(form.startsAt)) {
      return setSubmitError('End time must be after start time.');
    }

    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        startsAt: new Date(form.startsAt).toISOString(),
        ...(form.venue.trim() ? { venue: form.venue.trim() } : {}),
        ...(form.endsAt ? { endsAt: new Date(form.endsAt).toISOString() } : {}),
        ...(form.maxSeats ? { maxSeats: Number(form.maxSeats) } : {}),
        ...(form.imageUrl.trim() ? { imageUrl: normalizeUrl(form.imageUrl) } : {}),
      };
      const res = await client.post('/events/submit', payload);
      setNotice(res.data.message || 'Event submitted for admin approval.');
      setForm(EMPTY_FORM);
      setHostOpen(false);
      loadMine();
      refetch();
    } catch (err) {
      setSubmitError(err.userMessage);
    } finally {
      setBusy(false);
    }
  }

  const now = new Date();
  const items = (events ?? []).map((e) => ({ ...e, past: new Date(e.startsAt) < now }));

  const upcoming = items.filter((e) => !e.past);
  const past = items.filter((e) => e.past).reverse();

  const EventCard = ({ e }) => {
    const d = fmt(e.startsAt);
    const seatsLeft = e.maxSeats ? e.maxSeats - (e._count?.registrations ?? 0) : null;
    return (
      <Card interactive as={Link} to={`/events/${e.slug}`} className="flex gap-4">
        <div className="flex h-fit w-16 shrink-0 flex-col items-center rounded-xl bg-blue-600 py-2 text-white">
          <span className="text-lg font-extrabold leading-none">{d.day}</span>
          <span className="text-[10px] font-bold uppercase">{d.month}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {e.past ? <Badge variant="default">Past</Badge> : <Badge variant="success" dot>Upcoming</Badge>}
            {seatsLeft !== null && (
              <Badge variant={seatsLeft > 0 ? 'warning' : 'danger'}>
                {seatsLeft > 0 ? `${seatsLeft} seats left` : 'Full'}
              </Badge>
            )}
          </div>
          <h3 className="mt-2 truncate font-bold">{e.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-slate-500">{e.description}</p>
          <p className="mt-2 text-xs text-slate-500">
            <time dateTime={e.startsAt}>{d.time}</time>{e.venue ? ` · ${e.venue}` : ''}
            {e.organizer?.name ? ` · Hosted by ${e.organizer.name}` : ''}
          </p>
        </div>
      </Card>
    );
  };

  const valid = form.title.trim().length >= 3 && form.description.trim().length >= 10 && Boolean(form.startsAt);

  return (
    <div>
      <PageHeader
        eyebrow="Events"
        title="Workshops, hackathons & showcases"
        description="Explore upcoming community events or submit your own event to host after admin approval."
      />
      <section className="container-page py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-500">
            {items.length} published event{items.length === 1 ? '' : 's'}
          </p>
          <Button size="sm" onClick={openHostModal}>
            <PlusIcon className="size-4" />
            <span>Host an Event</span>
          </Button>
        </div>

        {notice && <Alert variant="success" className="mb-6">{notice}</Alert>}

        {user && myEvents.length > 0 && (
          <div className="mb-10 rounded-2xl border border-slate-200/80 bg-white p-5">
            <h2 className="text-base font-extrabold text-slate-900">Your Hosted Event Submissions</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {myEvents.map((ev) => {
                const statusBadge =
                  ev.approvalStatus === 'REJECTED'
                    ? { variant: 'danger', label: 'Not approved' }
                    : ev.isPublished || ev.approvalStatus === 'APPROVED'
                      ? { variant: 'success', label: 'Approved & Live' }
                      : { variant: 'warning', label: 'Pending admin approval' };
                return (
                  <Card key={ev.id} padded={false} className="p-4 bg-slate-50/70">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                      <span className="text-xs text-slate-400">
                        {new Date(ev.startsAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="mt-2 truncate text-sm font-bold text-slate-900">{ev.title}</h3>
                    {ev.venue && <p className="mt-0.5 truncate text-xs text-slate-500">{ev.venue}</p>}
                    {ev.reviewNote && (
                      <p className="mt-2 text-xs text-rose-600">Admin note: {ev.reviewNote}</p>
                    )}
                    {ev.isPublished && (
                      <Link to={`/events/${ev.slug}`} className="mt-2 inline-block text-xs font-semibold text-blue-600 hover:underline">
                        View public page →
                      </Link>
                    )}
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {error && <Alert variant="warning" title="Events are offline right now">{error}</Alert>}
        {loading ? (
          <LoadingState label="Loading events…" />
        ) : error ? null : items.length === 0 ? (
          <EmptyState
            title="No events published yet"
            description="Workshops, hackathons, and demo days will appear here once submitted and approved."
            action={<Button size="sm" onClick={openHostModal}>Host the first event</Button>}
          />
        ) : (
          <>
            {upcoming.length > 0 && (
              <>
                <h2 className="text-lg font-extrabold">Upcoming</h2>
                <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {upcoming.map((e) => <EventCard key={e.id} e={e} />)}
                </div>
              </>
            )}
            {past.length > 0 && (
              <>
                <h2 className="mt-12 text-lg font-extrabold text-slate-500">Past events</h2>
                <div className="mt-4 grid gap-5 opacity-90 sm:grid-cols-2 lg:grid-cols-3">
                  {past.map((e) => <EventCard key={e.id} e={e} />)}
                </div>
              </>
            )}
          </>
        )}
        <div className="mt-12 rounded-2xl bg-slate-950 p-8 text-center text-white">
          <h2 className="text-xl font-extrabold">Want to host an event, workshop, or hackathon?</h2>
          <p className="mt-2 text-sm text-slate-400">
            Submit your event details for admin review — once approved, it appears here for everyone to join.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Button size="sm" onClick={openHostModal}>
              {user ? 'Host an Event' : 'Sign in to Host an Event'}
            </Button>
          </div>
        </div>
      </section>

      <Modal
        open={hostOpen}
        onClose={() => setHostOpen(false)}
        title="Host an Event"
        size="lg"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setHostOpen(false)}>Cancel</Button>
            <Button size="sm" isLoading={busy} disabled={!valid} onClick={submitHostRequest}>
              Submit for admin approval
            </Button>
          </>
        }
      >
        <p className="mb-4 text-xs text-slate-500">
          Your event request will be sent to the admin team for review. Once approved, it will be published on the Events board.
        </p>
        {submitError && <Alert variant="error" className="mb-4">{submitError}</Alert>}
        <form onSubmit={submitHostRequest} className="grid gap-4 sm:grid-cols-2">
          <Field label="Event title" htmlFor="host-ev-title" required className="sm:col-span-2">
            <Input
              id="host-ev-title"
              value={form.title}
              onChange={set('title')}
              placeholder="AI Builders Weekend Hackathon"
            />
          </Field>
          <Field label="Venue or meeting link" htmlFor="host-ev-venue" className="sm:col-span-2">
            <Input
              id="host-ev-venue"
              value={form.venue}
              onChange={set('venue')}
              placeholder="Auditorium Hall / Google Meet / Discord"
            />
          </Field>
          <Field label="Starts at" htmlFor="host-ev-start" required>
            <Input id="host-ev-start" type="datetime-local" value={form.startsAt} onChange={set('startsAt')} />
          </Field>
          <Field label="Ends at (optional)" htmlFor="host-ev-end">
            <Input id="host-ev-end" type="datetime-local" value={form.endsAt} onChange={set('endsAt')} />
          </Field>
          <Field label="Max seats (optional)" htmlFor="host-ev-seats">
            <Input id="host-ev-seats" type="number" min="1" value={form.maxSeats} onChange={set('maxSeats')} placeholder="100" />
          </Field>
          <Field label="Banner image URL (optional)" htmlFor="host-ev-img">
            <Input id="host-ev-img" type="text" inputMode="url" value={form.imageUrl} onChange={set('imageUrl')} placeholder="https://..." />
          </Field>
          <Field label="Description" htmlFor="host-ev-desc" required className="sm:col-span-2">
            <Textarea
              id="host-ev-desc"
              rows={4}
              value={form.description}
              onChange={set('description')}
              placeholder="Agenda, prerequisites, speakers, or what attendees will learn..."
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
