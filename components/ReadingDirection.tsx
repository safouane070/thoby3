"use client";

import { Direction } from "radix-ui";
import type { ReactNode } from "react";
import { useLang } from "@/lib/language";

/** Radix (maatknoppen, vragen) krijgt de leesrichting apart: die kijkt niet naar <html dir>. */
export const ReadingDirection = ({ children }: { children: ReactNode }) => (
  <Direction.Provider dir={useLang() === "ar" ? "rtl" : "ltr"}>{children}</Direction.Provider>
);
