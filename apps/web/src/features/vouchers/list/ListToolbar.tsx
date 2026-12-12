import { Ban, ChevronDown, Copy, Download, Pencil, Trash2, Upload } from "lucide-react";
import { Button, Menu, MenuItem } from "@/shared/ui";

export type ListAction = "modify" | "copy" | "delete" | "cancel" | "import" | "export" | "print" | "email" | "sms" | "app";

const SHARE: Array<{ action: ListAction; label: string }> = [
  { action: "print", label: "Print" },
  { action: "email", label: "Email" },
  { action: "sms", label: "SMS" },
  { action: "app", label: "Send to app" },
];

const ICON = "size-[15px]";

/** Toolbar above the register: voucher actions on the selected row, then import / export / share. */
export function ListToolbar({ hint, onAction }: { hint: string; onAction: (action: ListAction) => void }) {
  return (
    <div className="flex w-full shrink-0 items-center justify-between gap-4 border-b border-border px-4 py-3">
      <p className="min-w-0 truncate text-[12px]/[normal] text-muted">{hint}</p>
      <div className="flex shrink-0 items-center gap-2">
        <Button size="sm" icon={<Pencil className={ICON} aria-hidden />} onClick={() => onAction("modify")}>
          Modify
        </Button>
        <Button size="sm" icon={<Copy className={ICON} aria-hidden />} onClick={() => onAction("copy")}>
          Copy
        </Button>
        <Button size="sm" variant="danger" icon={<Trash2 className={ICON} aria-hidden />} onClick={() => onAction("delete")}>
          Delete
        </Button>
        <Button size="sm" variant="danger" icon={<Ban className={ICON} aria-hidden />} onClick={() => onAction("cancel")}>
          Cancel
        </Button>
        <span className="h-6 w-px bg-border" aria-hidden />
        <Button size="sm" icon={<Upload className={ICON} aria-hidden />} onClick={() => onAction("import")}>
          Import
        </Button>
        <Button size="sm" icon={<Download className={ICON} aria-hidden />} onClick={() => onAction("export")}>
          Export
        </Button>
        <ShareMenu onAction={onAction} />
      </div>
    </div>
  );
}

function ShareMenu({ onAction }: { onAction: (action: ListAction) => void }) {
  return (
    <Menu
      label="Print, email, SMS or send to app"
      popupClassName="mt-1 w-44 py-1 shadow-[0px_8px_24px_#1018281F]"
      itemClassName="px-3"
      trigger={(props) => (
        <Button {...props} size="sm">
          Print · Email · SMS · App
          <ChevronDown className={ICON} aria-hidden />
        </Button>
      )}
    >
      {SHARE.map((item) => (
        <MenuItem key={item.action} onSelect={() => onAction(item.action)}>
          {item.label}
        </MenuItem>
      ))}
    </Menu>
  );
}
