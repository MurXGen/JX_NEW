import { useEffect } from "react";
import { useRouter } from "next/router";
import FullPageLoader from "@/components/ui/FullPageLoader";

/* Old address for logging a trade: opens the dashboard with the form up. */
export default function AddTradePage() {
  const router = useRouter();
  useEffect(() => { router.replace("/dashboard?log=1"); }, [router]);
  return <FullPageLoader />;
}
