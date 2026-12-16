import { notFound } from "next/navigation";

/** Any unknown path inside a locale renders the localized 404. */
export default function Missing() {
  notFound();
}
