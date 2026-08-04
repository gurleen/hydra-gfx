// Imported by the server. No React — manifests only. See design doc §6.1.
import { manifest as bug } from "./bug/manifest";
import { manifest as lowerThird } from "./lower-third/manifest";

export const manifests = [lowerThird, bug] as const;
