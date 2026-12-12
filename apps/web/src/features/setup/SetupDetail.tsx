import { Link, Navigate, useNavigate } from "@tanstack/react-router";
import { FileQuestion } from "lucide-react";
import { useHotkeys } from "@/shared/shortcuts/useHotkeys";
import { buttonClass, EmptyState } from "@/shared/ui";
import { setupItem, type SetupItem, type SetupSection } from "./data";
import { AccountMaster } from "./details/AccountMaster";
import { Appearance } from "./details/Appearance";
import { ChangeCurrentDate } from "./details/ChangeCurrentDate";
import { Environment } from "./details/Environment";
import { NotBuilt } from "./details/NotBuilt";
import { OtherMaster } from "./details/OtherMaster";
import { ProductMaster } from "./details/ProductMaster";
import { Registration } from "./details/Registration";

function Detail({ item }: { item: SetupItem }) {
  switch (`${item.section}/${item.slug}`) {
    case "masters/account-master":
      return <AccountMaster item={item} />;
    case "masters/product":
      return <ProductMaster item={item} />;
    case "masters/other-master":
      return <OtherMaster item={item} />;
    case "settings/environment-setting":
      return <Environment item={item} />;
    case "settings/change-company":
      // Change Company is the firm selection screen (02).
      return <Navigate to="/firms" replace />;
    case "settings/change-current-date":
      return <ChangeCurrentDate item={item} />;
    case "settings/registration":
      return <Registration item={item} />;
    case "settings/appearance":
      return <Appearance item={item} />;
    default:
      return <NotBuilt item={item} />;
  }
}

/** One opened master or setting (/masters/$slug, /settings/$slug). */
export function SetupDetail({ section, slug }: { section: SetupSection; slug: string }) {
  const navigate = useNavigate();
  useHotkeys({ Escape: () => void navigate({ to: "/setup" }) });

  const item = setupItem(section, slug);
  if (!item) {
    return (
      <div className="flex min-h-full flex-col gap-5 px-8 py-7">
        <EmptyState
          icon={FileQuestion}
          title={section === "masters" ? "Master not found" : "Setting not found"}
          action={
            <Link to="/setup" className={buttonClass({ variant: "primary" })}>
              Back to Masters &amp; Settings
            </Link>
          }
        >
          There is nothing at <span className="font-medium text-text">/{section}/{slug}</span>.
        </EmptyState>
      </div>
    );
  }
  return <Detail key={item.slug} item={item} />;
}
