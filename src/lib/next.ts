import { useSyncExternalStore } from "react";
const still = () => () => {};
/** On a sample phone that asks for it (public/lab.js, flag `next`): a screen that is being looked at before it goes out. */
export const useNext = (): boolean => useSyncExternalStore(still, () => document.documentElement.hasAttribute("data-next"), () => false);
