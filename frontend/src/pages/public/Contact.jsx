import { useState } from 'react';
import PageHeader from '../../components/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Field from '../../components/ui/Field.jsx';
import Input from '../../components/ui/Input.jsx';
import Textarea from '../../components/ui/Textarea.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import client from '../../api/client.js';
import focusFirstError from '../../utils/focusFirstError.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY = { name: '', email: '', subject: '', message: '' };

export default function Contact() {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [serverError, setServerError] = useState('');

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function validate() {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Please enter your name';
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email address';
    if (form.message.trim().length < 10) errs.message = 'Tell us a little more (at least 10 characters)';
    setErrors(errs);
    focusFirstError(errs, { name: 'c-name', email: 'c-email', message: 'c-message' });
    return Object.keys(errs).length === 0;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setSuccess('');
    setServerError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
      };
      if (form.subject.trim()) payload.subject = form.subject.trim();
      const res = await client.post('/contact', payload);
      setSuccess(res.data.message);
      setForm(EMPTY);
    } catch (err) {
      setServerError(err.userMessage);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Contact"
        title="Questions, feedback, or partnerships?"
        description="Send us a note and the IdeaLink team will get back to you."
      />

      <section className="container-page grid gap-8 py-12 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card>
            {success ? (
              <div className="py-6">
                <Alert variant="success" title="Message sent">{success}</Alert>
                <Button variant="secondary" className="mt-4" onClick={() => setSuccess('')}>
                  Send another message
                </Button>
              </div>
            ) : (
              <form onSubmit={onSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
                {serverError && <Alert variant="error" className="sm:col-span-2">{serverError}</Alert>}
                <Field label="Your name" htmlFor="c-name" required error={errors.name}>
                  <Input id="c-name" value={form.name} onChange={set('name')} invalid={!!errors.name} placeholder="Alex Rivera" />
                </Field>
                <Field label="Email" htmlFor="c-email" required error={errors.email}>
                  <Input id="c-email" type="email" value={form.email} onChange={set('email')} invalid={!!errors.email} placeholder="alex@university.edu" />
                </Field>
                <Field label="Subject (optional)" htmlFor="c-subject" className="sm:col-span-2">
                  <Input id="c-subject" value={form.subject} onChange={set('subject')} placeholder="What is this about?" />
                </Field>
                <Field label="Message" htmlFor="c-message" required error={errors.message} className="sm:col-span-2">
                  <Textarea
                    id="c-message"
                    rows={6}
                    value={form.message}
                    onChange={set('message')}
                    invalid={!!errors.message}
                    placeholder="Tell us what's on your mind…"
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Button type="submit" isLoading={submitting}>Send message</Button>
                </div>
              </form>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <h2 className="font-bold text-slate-900">Support &amp; Enquiries</h2>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li><span className="block text-xs font-bold uppercase text-slate-500">Platform</span>IdeaLink Student Network</li>
              <li><span className="block text-xs font-bold uppercase text-slate-500">Response time</span>Usually within 1–2 days</li>
            </ul>
          </Card>
          <Card tone="dark">
            <h2 className="font-bold text-white">Hosting a hackathon?</h2>
            <p className="mt-2 text-sm text-slate-300">
              Reach out if you&apos;d like your campus hackathon or showcase featured on IdeaLink Events.
            </p>
          </Card>
        </aside>
      </section>
    </div>
  );
}
