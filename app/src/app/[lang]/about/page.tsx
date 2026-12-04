import type { Metadata } from "next";
import { fmt } from "@/lib/i18n";
import { page, type LangParams } from "@/lib/page";
import { alternates } from "@/lib/seo";
import { SITE } from "@/lib/site";
import OpenHash from "@/components/OpenHash";
import PrivacyLink from "@/components/PrivacyLink";
import { Chevron, Mail, Shield } from "@/components/icons";

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang, d } = await page(params);
  return { title: d.footer.about, description: fmt(d.about.intro, { site: SITE }), alternates: alternates(lang, () => "/about") };
}

/** Dátum, od ktorého platia podmienky a zásady (pri zmene textov ho posuň). */
const EFFECTIVE = "2026-12-04";

export default async function About({ params }: { params: LangParams }) {
  const { lang, d } = await page(params);
  const a = d.about;
  const contact = process.env.CONTACT_EMAIL;
  const operator = process.env.OPERATOR_NAME;
  const date = new Date(EFFECTIVE).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });
  const item = (id: string | undefined, title: string, body: React.ReactNode, open = false) => (
    <details key={title} id={id} className="faq" open={open}>
      <summary><b>{title}</b><Chevron /></summary>
      <div className="faq-a">{body}</div>
    </details>
  );
  return (
    <div className="bento">
      <OpenHash />
      <div className="tile w4 ab-head">
        <h1>{fmt(a.title, { site: SITE })}</h1>
        <p>{fmt(a.intro, { site: SITE })}</p>
      </div>
      <section className="tile w4 faqs" aria-labelledby="faq">
        <div className="lbl" id="faq"><span>{a.faqTitle}</span></div>
        {a.faq.map((f, i) => item(undefined, fmt(f.q, { site: SITE }), <p>{fmt(f.a, { site: SITE })}</p>, i === 0))}
      </section>
      <section className="tile w4 faqs" aria-labelledby="legal">
        <div className="lbl" id="legal"><span>{a.legalTitle}</span></div>
        <small className="muted ab-date">{fmt(a.updated, { date })}</small>
        {a.legal.map((l) => item(l.id, l.title, (
          <>
            {l.id === "privacy" && operator && <p>{fmt(a.controller, { name: operator })}</p>}
            {l.body.map((p, i) => <p key={i}>{fmt(p, { site: SITE })}</p>)}
            {l.id === "privacy" && contact && <p>{fmt(a.contactLine, { email: contact })}</p>}
          </>
        )))}
      </section>
      <div className="tile w4 ab-contact">
        <div className="lbl"><span>{a.contactTitle}</span></div>
        <div className="ab-acts">
          {contact && <a className="btn soft" href={`mailto:${contact}`}><Mail />{a.write}</a>}
          <PrivacyLink className="btn soft" label={a.privacySettings} icon={<Shield />} />
        </div>
        {contact && <small className="muted">{contact}</small>}
      </div>
    </div>
  );
}
