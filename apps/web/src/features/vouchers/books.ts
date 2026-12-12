import type { Book, BookConfig, VoucherType } from "@fm/domain";
import { useBookConfig } from "@/shared/api";

/** What the screens add to the server's book configuration: titles, labels and routes. */
interface BookScreens {
  title: string;
  /** Lower-case noun used in labels: "Add cash entry". */
  noun: string;
  /** Heading of the printed register and name of the exported file. */
  registerName: string;
  listPath: "/cash" | "/bank";
  formPath: "/cash/new" | "/bank/new";
  quickPath: "/cash/quick" | "/bank/quick";
}

/** One book as the voucher screens use it: number series and book account from the API, labels and routes from here. */
export type BookInfo = BookConfig & BookScreens;

const SCREENS: Record<Book, BookScreens> = {
  cash: { title: "Cash Entry", noun: "cash", registerName: "Cash Book", listPath: "/cash", formPath: "/cash/new", quickPath: "/cash/quick" },
  bank: { title: "Bank Entry", noun: "bank", registerName: "Bank Book", listPath: "/bank", formPath: "/bank/new", quickPath: "/bank/quick" },
};

export const useBook = (book: Book): BookInfo => {
  const config = useBookConfig(book);
  return { ...config, ...SCREENS[book] };
};

export const otherBook = (book: Book): Book => (book === "cash" ? "bank" : "cash");

/** Where the form of the other book lives (a link may carry a voucher id of either book). */
export const formPathOf = (book: Book): BookScreens["formPath"] => SCREENS[book].formPath;

export const VOUCHER_TYPE_LABEL: Record<VoucherType, string> = { payment: "Payment", receipt: "Receipt" };
