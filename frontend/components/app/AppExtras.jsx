/* App-only parts that render nothing on the server, so _app can load them
   after hydration and public pages (Page.site = true) never download them.
   Do not lazy-load anything that wraps page content in _app: Next does not
   preload it before hydration and the page ends up rendered twice. */
import BackgroundBinanceSync from "@/api/BackgroundBinanceSync";
import PwaSplash from "@/components/pwa/PwaSplash";

export default function AppExtras() {
  return (
    <>
      <PwaSplash />
      <BackgroundBinanceSync />
    </>
  );
}
