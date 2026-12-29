/* /contact: one card per reason to write, each with a ready subject line. */

import SiteShell from "@/components/site/SiteShell";
import SiteHead, { crumbLd } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import s from "@/components/site/Page.module.css";

const EMAIL = "officialjournalx@gmail.com";
const DESC =
  "Get in touch with the JournalX team for product support, billing help, partnership inquiries, or feedback. We're here to help you make the most of your journaling experience.";
const mail = (subject) => `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}`;

export default function ContactUs() {
  return (
    <>
      <SiteHead title="Contact Us | JournalX" desc={DESC} path="/contact" ld={[crumbLd([["Contact", "/contact"]])]} />
      <SiteShell>
        <PageHero
          crumbs={[["Contact"]]}
          title="Contact us"
          lead={<>Pick what it is about and write to us. We reply within 1 to 2 business days. Our address is <a className="st-link" href={`mailto:${EMAIL}`}>{EMAIL}</a>.</>}
        />
        <div className={`st-wrap ${s.plansSec}`}>
          <div className={s.desks}>
            <section className={s.deskCard} data-tone="gold">
              <h2>General questions</h2>
              <p>Questions about features, feedback or ideas for the journal.</p>
              <a className="st-btn" href={mail("Question about JournalX")}>Ask a question</a>
            </section>
            <section className={s.deskCard} data-tone="plan">
              <h2>Technical support</h2>
              <p>Trouble with login, your subscription or data sync? Include your registered email, what happened and any screenshots.</p>
              <a className="st-btn" href={mail("Technical Support - JournalX")}>Get support</a>
            </section>
            <section className={s.deskCard} data-tone="win">
              <h2>Billing and payments</h2>
              <p>For refunds, read the <a className="st-link" href="/refund-policy">refund policy</a> first, then send us your transaction ID.</p>
              <p className={s.phone}>Phone: <a href="tel:+917977960242">+91 7977960242</a></p>
              <a className="st-btn" href={mail("Billing - JournalX")}>Write about billing</a>
            </section>
            <section className={s.deskCard} data-tone="loss">
              <h2>Partnerships</h2>
              <p>We work with trading educators, communities and technology partners who care about psychology and discipline.</p>
              <a className="st-btn" href={mail("Partnership - JournalX")}>Propose a partnership</a>
            </section>
          </div>
        </div>
        <div className="st-sec st-soft">
          <div className={`st-wrap ${s.info}`}>
            <section>
              <h2>Support hours</h2>
              <p>Monday to Saturday, <b>10:00 AM to 7:00 PM IST</b>. Messages sent on holidays or weekends are answered on the next working day.</p>
              <p>Your messages are confidential. We do not sell, rent or share your personal information. See our <a className="st-link" href="/privacy-policy">privacy policy</a>.</p>
            </section>
            <section>
              <h2>Registered business</h2>
              <p>JournalX is operated by a registered MSME entity in India and works remotely.</p>
              <p><b>Udyam registration:</b> UDYAM-MH-19-0386866<br /><b>Location:</b> Mumbai, Maharashtra, India</p>
            </section>
          </div>
          <div className="st-wrap">
            <p className={s.fine}>JournalX is a journaling and analytics platform for self-analysis and reflection. We do not offer trading signals or financial advice. Last updated: 2025-11-01.</p>
          </div>
        </div>
      </SiteShell>
    </>
  );
}
ContactUs.site = true;
