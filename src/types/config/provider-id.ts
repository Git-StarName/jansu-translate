import { z } from "zod"

/** A provider id stored in config. */
export const storedProviderIdSchema = z.string().nonempty()

/** An optional id, which an empty string satisfies as before. */
export const optionalStoredProviderIdSchema = z.string().optional()

/** A list of provider ids. */
export const storedProviderIdListSchema = z.array(z.string().min(1))
