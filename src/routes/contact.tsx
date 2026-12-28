import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CircleCheck, MessageSquare, LifeBuoy, Lightbulb, Mail } from 'lucide-react';
import { SiteShell } from '@/components/site/site-shell';
import { sendContactMessage } from '@/lib/contact.functions';
import { contactSchema } from '@/lib/contact';
import { socialImageMeta } from '@/lib/brand';

export const Route = createFileRoute('/contact')({
  head: () => ({ meta: [{ title: 'Contact — Fintotac' }, { name: 'description', content: 'Questions, feedback or ideas for Fintotac? Send us a message.' }, { property: 'og:title', content: 'Contact — Fintotac' }, { property: 'og:description', content: 'Questions, feedback or ideas for Fintotac? Send us a message.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }, ...socialImageMeta] }),
  component: ContactPage,
});
function ContactPage() {
  const [form, setForm] = useState({ name: '', email: '', message: '', trap: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const send = useServerFn(sendContactMessage);
  const mutation = useMutation({ mutationFn: send, onSuccess: result => { if (result.ok) setDone(true); else setError('Your message wasn’t sent. Please try again.'); }, onError: () => setError('Your message wasn’t sent. Please try again.') });
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [key]: e.target.value });
  const submit = (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    const parsed = contactSchema.safeParse(form);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check the form and try again.'); return; }
    mutation.mutate({ data: parsed.data });
  };
  return <SiteShell>
    <section className="page-hero"><div className="site-eyebrow"><span/>CONTACT</div><h1>Let’s talk<span>.</span></h1><p>Questions, feedback or an idea for Fintotac? Send us a message.</p></section>
    <section className="site-section contact-grid">
      <div className="contact-points">
        <article><MessageSquare size={22}/><div><h3>General questions</h3><p>Anything about how Fintotac works.</p></div></article>
        <article><LifeBuoy size={22}/><div><h3>Help with your account</h3><p>Trouble logging in or with your practice portfolio.</p></div></article>
        <article><Lightbulb size={22}/><div><h3>Ideas and feedback</h3><p>Tell us what would make Fintotac better for you.</p></div></article>
        <article><Mail size={22}/><div><h3>Email us directly</h3><p><a className="contact-email" href="mailto:fintotac@gmail.com">fintotac@gmail.com</a></p></div></article>
      </div>
      <div className="site-card">
        {done ? <div className="contact-done" role="status"><CircleCheck size={36}/><h2>Message sent</h2><p>Thanks, {form.name.trim()}. We’ve received your message.</p><button type="button" className="site-link-button" onClick={() => { setForm({ name: '', email: '', message: '', trap: '' }); setDone(false); }}>Send another message</button></div> :
        <form className="site-form" onSubmit={submit} noValidate>
          <label htmlFor="contact-name">Name</label>
          <input id="contact-name" autoComplete="name" maxLength={100} value={form.name} onChange={set('name')}/>
          <label htmlFor="contact-email">Email</label>
          <input id="contact-email" type="email" autoComplete="email" maxLength={255} value={form.email} onChange={set('email')}/>
          <label htmlFor="contact-message">Message</label>
          <textarea id="contact-message" rows={6} maxLength={4000} value={form.message} onChange={set('message')}/>
          <div className="form-trap" aria-hidden="true"><label htmlFor="contact-website">Website</label><input id="contact-website" tabIndex={-1} autoComplete="off" value={form.trap} onChange={set('trap')}/></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="site-button wide" disabled={mutation.isPending}>{mutation.isPending ? 'Sending…' : 'Send message'}</button>
        </form>}
      </div>
    </section>
  </SiteShell>;
}
