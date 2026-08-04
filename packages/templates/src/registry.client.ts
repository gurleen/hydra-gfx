// Imported by control + renderer. Pulls in template *components*, so this
// module must never be imported by the server — see design doc §6.1.
import bug from "./bug";
import lowerThird from "./lower-third";

export const templates = [lowerThird, bug] as const;

export type TemplateRegistry = typeof templates;
