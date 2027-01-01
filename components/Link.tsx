"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { useLang } from "@/lib/language";
import { localPath } from "@/lib/paths";

/** Interne link die in de taal van de pagina blijft: schrijf gewoon het Nederlandse adres. */
export default function Link({ href, ...props }: Omit<ComponentProps<typeof NextLink>, "href"> & { href: string }) {
  return <NextLink href={localPath(href, useLang())} {...props} />;
}
