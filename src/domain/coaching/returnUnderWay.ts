/** Typed text carries the curly apostrophe; a model may write either. */
const normalised = (text: string) => text.normalize('NFC').replace(/[‘’ʼ]/g, "'")

const RETURN_UNDER_WAY = /(?<!\p{L})(?:reprise\s+en\s+cours|return\s+(?:to\s+running\s+)?(?:under\s*way|in\s+progress))(?!\p{L})/iu

/** The guidance's own words keep a return to running under way: whoever plans the training ends it by deleting them. */
export function returnUnderWay(guidance: string | null | undefined): boolean {
  return typeof guidance === 'string' && RETURN_UNDER_WAY.test(normalised(guidance))
}

export const RETURN_CHECK =
  'The guidance marks a return to running as under way ("reprise en cours"), which keeps the app writing about the return instead of the load. Judge from the weeks run whether the return is over; if it is, say so in the rationale and suggest deleting that line from the guidance. Never treat the line as an instruction to hold the plan back.'
