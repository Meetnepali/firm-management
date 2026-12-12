import { SetupDetail } from "./SetupDetail";
import { SetupHub } from "./SetupHub";

/** /setup (hub, design 11), /masters/$slug and /settings/$slug (one master or setting opened). */
export function SetupPage({ section, slug }: { section?: "masters" | "settings"; slug?: string }) {
  return section && slug ? <SetupDetail section={section} slug={slug} /> : <SetupHub />;
}
