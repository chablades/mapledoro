import { registerHooks } from "node:module";
import { resolve } from "./resolveTs.mjs";

registerHooks({ resolve });
