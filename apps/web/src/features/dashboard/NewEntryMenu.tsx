import { Plus } from "lucide-react";
import { Button, Kbd, Menu, MenuItem } from "@/shared/ui";
import { NEW_ENTRY_OPTIONS } from "./actions";

export function NewEntryMenu() {
  return (
    <Menu
      label="New entry"
      className="flex shrink-0"
      popupClassName="mt-1.5 w-56 py-1.5 shadow-lg -outline-offset-1"
      trigger={(props) => (
        <Button {...props} variant="primary" size="lg" icon={<Plus className="size-4" aria-hidden />} className="focus-visible:ring-offset-2">
          New entry
        </Button>
      )}
    >
      {NEW_ENTRY_OPTIONS.map((option) => (
        <MenuItem key={option.to} to={option.to}>
          {option.label}
          <Kbd>{option.shortcut}</Kbd>
        </MenuItem>
      ))}
    </Menu>
  );
}
