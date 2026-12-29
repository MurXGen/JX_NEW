/* Upgrade prompt for every plan limit (trade cap, history lock, import
   allowance). On the dashboard there is one upgrade window: if it is listening,
   it opens with this reason and this one stays closed. */

import { useEffect, useState } from "react";
import CheckoutWindow from "@/components/payments/CheckoutWindow";

export default function UpgradeSheet({ open, onClose, title = "Upgrade to keep going", reason = "You have reached your Free plan limit." }) {
  const [here, setHere] = useState(false);
  useEffect(() => {
    if (!open) { setHere(false); return; }
    if (window.__jxUpgradeHost) {
      window.dispatchEvent(new CustomEvent("jx-open-upgrade", { detail: { title, sub: reason } }));
      onClose?.();
    } else setHere(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return <CheckoutWindow open={open && here} onClose={onClose} title={title} lead={reason} />;
}
