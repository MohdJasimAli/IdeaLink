import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import Card from '../../components/ui/Card.jsx';
import Field from '../../components/ui/Field.jsx';
import Input from '../../components/ui/Input.jsx';
import Button from '../../components/ui/Button.jsx';
import Alert from '../../components/ui/Alert.jsx';
import focusFirstError from '../../utils/focusFirstError.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY = { name: '', email: '', college: '', department: '', year: '', phone: '', password: '', confirm: '' };

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  function validate() {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Please enter your full name';
    if (!EMAIL_RE.test(form.email.trim())) errs.email = 'Enter a valid email address';
    if (form.password.length < 8 || !/[a-z]/i.test(form.password) || !/\d/.test(form.password)) {
      errs.password = 'At least 8 characters with a letter and a number';
    }
    if (form.confirm !== form.password) errs.confirm = 'Passwords do not match';
    setErrors(errs);
    focusFirstError(errs, {
      name: 'r-name',
      email: 'r-email',
      password: 'r-pass',
      confirm: 'r-confirm',
    });
    return Object.keys(errs).length === 0;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        college: form.college.trim(),
        department: form.department.trim(),
        year: form.year.trim(),
        password: form.password,
      };
      if (form.phone.trim()) payload.phone = form.phone.trim();
      await register(payload);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(err.userMessage);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="container-page flex justify-center py-14">
      <Card className="w-full max-w-lg">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600">Join IdeaLink</p>
        <h1 className="mt-1.5 text-2xl font-extrabold text-slate-900">Create your IdeaLink account</h1>
        <p className="mt-1 text-sm text-slate-500">
          Open to everyone — share ideas, launch projects, and collaborate with builders anywhere.
        </p>

        <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
          {serverError && <Alert variant="error" className="sm:col-span-2">{serverError}</Alert>}

          <Field label="Full name" htmlFor="r-name" required error={errors.name} className="sm:col-span-2">
            <Input id="r-name" autoComplete="name" value={form.name} invalid={!!errors.name} onChange={set('name')} placeholder="Alex Rivera" />
          </Field>

          <Field label="Email" htmlFor="r-email" required error={errors.email} className="sm:col-span-2">
            <Input id="r-email" type="email" autoComplete="email" value={form.email} invalid={!!errors.email} onChange={set('email')} placeholder="alex@example.com" />
          </Field>

          <Field label="Organization / College (optional)" htmlFor="r-college" className="sm:col-span-2">
            <Input id="r-college" value={form.college} onChange={set('college')} placeholder="Company, University, or Independent" />
          </Field>

          <Field label="Role / Specialty (optional)" htmlFor="r-dept">
            <Input id="r-dept" value={form.department} onChange={set('department')} placeholder="Full-Stack Dev, Designer, Student…" />
          </Field>

          <Field label="Experience / Year (optional)" htmlFor="r-year">
            <Input id="r-year" value={form.year} onChange={set('year')} placeholder="e.g. 2 yrs, 3rd Year, Hobbyist" />
          </Field>

          <Field label="Password" htmlFor="r-pass" required error={errors.password} hint="Min 8 chars, letter + number">
            <Input id="r-pass" type="password" autoComplete="new-password" value={form.password} invalid={!!errors.password} onChange={set('password')} />
          </Field>

          <Field label="Confirm password" htmlFor="r-confirm" required error={errors.confirm}>
            <Input id="r-confirm" type="password" autoComplete="new-password" value={form.confirm} invalid={!!errors.confirm} onChange={set('confirm')} />
          </Field>

          <div className="sm:col-span-2">
            <Button type="submit" isLoading={submitting} className="w-full">Create account</Button>
          </div>
        </form>

        <p className="mt-5 text-center text-sm text-slate-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-blue-600 hover:underline">Sign in</Link>
        </p>
      </Card>
    </div>
  );
}
