import type { Licence } from "@fm/domain";
import { resetDb } from "../db";
import { LICENCE } from "../seed";

/** Software licence (organisation-level, the same for every firm). */
export const licence = (): Licence => LICENCE;

/** Demo environments only: throw away everything entered and start again from the seed. */
export const resetDemoData = (): void => resetDb();
