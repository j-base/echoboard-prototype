import Image from "next/image";
import glyph from "@/app/icon.svg";
import styles from "./ui.module.css";

const GLYPH_SIZE = 24;

// The text takes the colour of what holds it, so the wordmark reads on a light bar or a dark one.
export function Wordmark() {
  return (
    <span className={styles.wordmark}>
      <Image src={glyph} alt="" width={GLYPH_SIZE} height={GLYPH_SIZE} />
      Echoboard
    </span>
  );
}
