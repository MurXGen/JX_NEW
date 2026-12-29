"use client";

/* /profile: the same Settings as inside the dashboard, as a page. */

import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import { siteFonts } from "@/components/site/fonts";
import s from "@/components/app/Settings.module.css";
import SettingsPanel from "@/components/revampV2/SettingsPanel";
import { getFromIndexedDB } from "@/utils/indexedDB";

export default function ProfilePage() {
  const router = useRouter();
  const [userData, setUserData] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const u = await getFromIndexedDB("user-data");
        if (active) setUserData(u);
      } catch {
        /* keep null → SettingsPanel shows sensible fallbacks */
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className={`st st-over jxs ${siteFonts} ${s.page}`}>
      <Head><title>Settings | JournalX</title></Head>
      <main>
        <p><a href="/dashboard" className="st-link">Back to the dashboard</a></p>
        <SettingsPanel
          titleAs="h1"
          user={userData}
          onNavigate={(id) => router.push(`/dashboard?view=${id}`)}
          onSupport={() => router.push("/dashboard?support=1")}
          onSwitchJournal={() => router.push("/accounts")}
        />
      </main>
    </div>
  );
}
