// De ontwikkelversie van jsx-runtime.ts (next dev).
import * as dev from "react/jsx-dev-runtime";
import { allowTranslation } from "./jsx-runtime";

export type { JSX } from "react/jsx-runtime";
export const Fragment = dev.Fragment;
type Args = Parameters<typeof dev.jsxDEV>;
export const jsxDEV = (type: Args[0], props: Args[1], ...rest: [Args[2], Args[3], Args[4]?, Args[5]?]) => dev.jsxDEV(type, allowTranslation(type, props), ...rest);
