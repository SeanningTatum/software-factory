import type { NavItem } from "#/app/nav.ts";

export const nav: ReadonlyArray<NavItem> = [{ to: "/chat", label: "Chat", when: "signed-in" }];
