// Alle woordenlijsten tegelijk: alleen voor de build en de Cloudflare-functies. De browser laadt er één (lib/language.ts).
import ar from "../i18n/ar.json";
import da from "../i18n/da.json";
import de from "../i18n/de.json";
import en from "../i18n/en.json";
import es from "../i18n/es.json";
import fr from "../i18n/fr.json";
import it from "../i18n/it.json";
import no from "../i18n/no.json";
import { translator, type Dict, type Lang } from "./translate";

const DICTS: Record<Lang, Dict> = { nl: {}, en, de, fr, it, da, es, no, ar };
export const translatorFor = (lang: Lang) => translator(lang, DICTS[lang]);
