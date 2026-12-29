/* /refer: where an invite link lands (?ref=<id>). The id is carried through to
   every sign-up button. */

import { useRouter } from "next/router";
import SiteShell from "@/components/site/SiteShell";
import SiteHead, { SITE_URL } from "@/components/site/SiteHead";
import PageHero from "@/components/site/PageHero";
import { RowsArt } from "@/components/site/Art";
import { Close, Hl } from "@/components/site/landing/Sections";
import s from "@/components/site/Page.module.css";

const TITLE = "Refer a friend to JournalX, start free, no card";
const DESC =
  "A friend invited you to JournalX, the trading journal that finds your edge in under 10 seconds. Start free, no credit card required. Track win rate, R-multiples, risk, drawdown and psychology across forex, futures, stocks, options and crypto.";
const KEYWORDS = "JournalX referral, trading journal invite, refer a friend trading journal, free trading journal, trading journal no credit card, trade analytics, trading psychology app, journalx";

const STEPS = [
  ["gold", "Create your free account", "Sign up in seconds with no credit card and no commitment. Your first journal is ready instantly."],
  ["plan", "Log your trades", "Add trades by hand, import them from your broker, or mark them on a chart. Quick or detailed, your call."],
  ["win", "Find your edge", "Win rate, R-multiples, drawdown, payoff and psychology are worked out for you, so you know what to fix."],
];

const PAGE_LD = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: TITLE,
  description: DESC,
  url: `${SITE_URL}/refer`,
  isPartOf: { "@type": "WebSite", name: "JournalX", url: SITE_URL },
};

export default function ReferPage() {
  const ref = useRouter().query?.ref;
  const register = ref ? `/register?ref=${encodeURIComponent(String(ref))}` : "/register";

  return (
    <>
      <SiteHead title={TITLE} desc={DESC} keywords={KEYWORDS} path="/refer" ld={[PAGE_LD]} />
      <SiteShell>
        <PageHero
          title="A friend invited you to JournalX"
          lead="It is the trading journal that turns every trade into the numbers that grow an account: win rate, R-multiples, risk, drawdown and psychology."
          actions={[["Start free", register], ["I have an account", "/login"]]}
          note="Free plan, no card needed. Your data stays private."
          art={(
            <div className={s.cover}>
              <RowsArt title="What your first month could show" rows={[["Best setup, breakouts", "+$540"], ["Trades taken calm", "+$1,120"], ["Moved stops", "-$310"], ["Revenge trades", "-$615"]]} />
              <p className={s.sampleNote}>Sample results</p>
            </div>
          )}
        />
        <section className="st-sec st-soft" aria-labelledby="steps-title">
          <div className="st-wrap">
            <div className="st-head"><h2 id="steps-title">Set up in <Hl>three steps</Hl></h2></div>
            <ol className={s.steps3}>{STEPS.map(([tone, h, p]) => <li key={h} data-tone={tone}><h3>{h}</h3><p>{p}</p></li>)}</ol>
            <p className={s.fine}>
              JournalX is a journaling and analytics tool only and does not provide financial advice or services. The
              referral programme is offered at JournalX&apos;s discretion and may be changed or ended at any time.
            </p>
          </div>
        </section>
        <Close title={<>Ready to <Hl tone="#fff">find your edge?</Hl></>} text="It only takes a minute, and it is free to start." href={register} second={["See all features", "/features"]} />
      </SiteShell>
    </>
  );
}
ReferPage.site = true;
