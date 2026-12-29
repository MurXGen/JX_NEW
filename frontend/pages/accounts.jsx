"use client";

/* /accounts: every journal with its balance and result. Picking one makes it
   the current journal and opens the dashboard. */

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import Cookies from "js-cookie";
import JournalsModal, { Journal } from "@/components/revampV2/JournalsModal";
import FullPageLoader from "@/components/ui/FullPageLoader";
import { siteFonts } from "@/components/site/fonts";
import da from "@/components/app/Data.module.css";
import s from "@/components/app/Settings.module.css";
import { fetchAccountsAndTrades } from "@/utils/fetchAccountAndTrades";

const TONES = ["gold", "violet", "plan", "peach"];

export default function AccountsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState([]);
  const [trades, setTrades] = useState([]);
  const [win, setWin] = useState(null); // "new" or the id of the journal to edit

  useEffect(() => {
    (async () => {
      const result = await fetchAccountsAndTrades();
      if (result.redirectToLogin) {
        router.push("/login");
        return;
      }
      setAccounts(result.accounts || []);
      setTrades(result.trades || []);
      setLoading(false);
    })();
  }, [router]);

  const currentId = Cookies.get("accountId");
  const stats = useMemo(() => Object.fromEntries(accounts.map((a) => {
    const own = trades.filter((t) => t.accountId === a._id && t.closeTime);
    return [a._id, { n: own.length, net: own.reduce((x, t) => x + (Number(t.pnl) || 0), 0) }];
  })), [accounts, trades]);

  const switchTo = (acc) => {
    Cookies.set("accountId", acc._id, { expires: 365 });
    Cookies.set("selectedAccount", acc._id, { expires: 365 });
    try { localStorage.setItem("jx-account-id", acc._id); } catch {}
    router.push("/dashboard");
  };

  if (loading) return <FullPageLoader label="Loading your journals…" />;

  return (
    <div className={`st st-over jxs ${siteFonts} ${s.page}`}>
      <Head><title>Journals | JournalX</title></Head>
      <main className={da.root}>
        <a href="/dashboard" className="st-link">Back to the dashboard</a>
        <header className={s.pageHead}>
          <div>
            <h1>Journals</h1>
            <p>Pick one to open it.</p>
          </div>
          <button type="button" className="st-btn st-btn--sm st-btn--gold" onClick={() => setWin("new")}>New journal</button>
        </header>
        {accounts.length ? (
          <ul className={`${s.journals} ${s.wide}`}>
            {accounts.map((acc, i) => {
              const { n, net } = stats[acc._id];
              return <Journal key={acc._id} acc={acc} tint={TONES[i % TONES.length]} on={acc._id === currentId} balance={(acc.startingBalance?.amount || 0) + net} net={net} count={n} onPick={() => switchTo(acc)} onEdit={() => setWin(acc._id)} />;
            })}
          </ul>
        ) : <div className={s.none}><b>No journals yet</b><p>Make one to start logging trades.</p></div>}
      </main>
      <JournalsModal open={!!win} onClose={() => setWin(null)} accounts={accounts} trades={trades} currentAccountId={currentId} initialView="create" editAccountId={win === "new" ? null : win} />
    </div>
  );
}
