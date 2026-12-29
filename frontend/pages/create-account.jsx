/* /create-account: make a journal, or edit the current one with ?mode=edit.
   ("Account" in the API is a journal in the product.) */

import { useEffect, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import axios from "axios";
import Cookies from "js-cookie";
import AuthPage from "@/components/site/auth/AuthPage";
import { Say, Submit, errText, formCss as s, useSay } from "@/components/site/auth/parts";
import { JournalFields, JournalPreview } from "@/components/authFlow/JournalParts";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";
import { canAddAccount } from "@/utils/planRestrictions";

const API = `${process.env.NEXT_PUBLIC_API_URL}/api/account`;

export default function JournalPage() {
  const router = useRouter();
  const editing = router.query.mode === "edit";
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [balance, setBalance] = useState("");
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const { m, say, at } = useSay();

  useEffect(() => {
    if (!editing) return;
    getFromIndexedDB("user-data").then((user) => {
      const j = user?.accounts?.find((a) => a._id === Cookies.get("accountId"));
      if (!j) return;
      setName(j.name || "");
      setCurrency((j.currency || "INR").toUpperCase());
      setBalance(String(j.startingBalance?.amount ?? ""));
    }).catch(() => {});
  }, [editing]);

  const save = async (e) => {
    e.preventDefault();
    if (!name.trim()) return say("bad", "Give your journal a name", "name");
    if (balance === "" || Number.isNaN(Number(balance))) return say("bad", "Enter a balance, or 0", "balance");
    setBusy(true);
    try {
      if (!editing) {
        const user = await getFromIndexedDB("user-data");
        if (!canAddAccount(user, user?.accounts?.length || 0)) { setFull(true); return; }
      }
      const body = { accountName: name.trim(), currency, balance: Number(balance) };
      if (editing) {
        body.accountId = Cookies.get("accountId");
        if (!body.accountId) { say("bad", "Open the journal you want to edit first."); return; }
      }
      const res = await axios.post(`${API}/${editing ? "update" : "create"}`, body, { withCredentials: true });
      await saveToIndexedDB("user-data", res.data.userData);
      router.push("/accounts");
    } catch (err) {
      say("bad", err.response?.status === 401 ? "Log in first, then save your journal." : errText(err, "We could not save your journal. Try again."));
    } finally { setBusy(false); }
  };

  return (
    <>
      <Head><title>{editing ? "Edit journal" : "New journal"} | JournalX</title><meta name="robots" content="noindex, nofollow" /></Head>
      <AuthPage
        title={editing ? "Edit your journal" : "Start a new journal"}
        lead="Keep one journal for each account you trade, so their results never mix."
        aside={<JournalPreview name={name} note={currency} currency={currency} balance={balance} />}
      >
        <form className={s.form} onSubmit={save} noValidate>
          <Say m={m} />
          {full && <p className={s.say} data-tone="gold">Your plan has no room for another journal. <a className="st-link" href="/pricing">See plans</a></p>}
          <JournalFields name={name} onName={setName} currency={currency} onCurrency={setCurrency} balance={balance} onBalance={setBalance} at={at} />
          <Submit busy={busy} busyText="Saving">{editing ? "Save changes" : "Create journal"}</Submit>
          <a className="st-btn" href="/accounts">Cancel</a>
        </form>
      </AuthPage>
    </>
  );
}
JournalPage.site = true;
