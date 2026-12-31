import { Wordmark } from "@/components/landing/Wordmark";
import { isSigned, signatureHref } from "./signature";
import styles from "./NoviSignature.module.css";

/**
 * «Hecha con novi», the last thing of an invitation, in the color of the text
 * around it. `foot` puts it at the bottom of its section, over the drawing; a
 * scene moves it with `signature` of its context. Without a referrer, because
 * the address of the invitation can carry the guest's token.
 */
export function NoviSignature({ data, design, foot = false }: { data: { capabilities: object }; design: string; foot?: boolean }) {
  if (!isSigned(data)) return null;
  return <a className={foot ? `${styles.signature} ${styles.foot}` : styles.signature} data-signature="" href={signatureHref(design)} target="_blank" rel="noopener noreferrer">
    <span>Hecha con <Wordmark className={styles.mark} /></span>
  </a>;
}
