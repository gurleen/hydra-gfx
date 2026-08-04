import { defineTemplate } from "@hydra/template-kit";
import { Bug } from "./component";
import { BugControl } from "./control";
import { manifest } from "./manifest";

export default defineTemplate({ manifest, component: Bug, control: BugControl });
