import { notFound } from "next/navigation";
import AtelierBaston from "./AtelierBaston";

/** Atelier d'animation de La Baston du Midi : développement seulement (404 en production). */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <AtelierBaston />;
}
