import { SENTIMENT_LABELS, THEME_LABELS, URGENCY_LABELS } from "@/lib/domain";
import { formatEvidence, formatList } from "@/lib/format";
import type { ItemContent } from "@/server/queries/worklist";
import { ACTION_RULES } from "@/server/rules/action-rules";
import styles from "./decision.module.css";

type Explained = Pick<
  ItemContent,
  "actionRule" | "theme" | "themeEvidence" | "sentiment" | "sentimentEvidence" | "urgency" | "urgencyEvidence"
>;

type Rule = (typeof ACTION_RULES)[number];

function conditionsOf(rule: Rule): string {
  const conditions = [
    rule.sentiment === "any" ? null : `sentiment is ${SENTIMENT_LABELS[rule.sentiment]}`,
    rule.urgency === "any" ? null : `urgency is ${URGENCY_LABELS[rule.urgency]}`,
    rule.theme === "any" ? null : `theme is ${THEME_LABELS[rule.theme]}`,
  ].filter((condition) => condition !== null);
  return conditions.length === 0 ? "any labels" : `when ${formatList(conditions)}`;
}

// A <details> opens and closes with no script, so the panel stays a server component. It starts open:
// the rule and the words behind each label are what the page is there to show.
export function ExplainPanel({ item }: { item: Explained }) {
  const rule = ACTION_RULES.find((candidate) => candidate.rule === item.actionRule);
  return (
    <details open>
      <summary className={styles.explainToggle}>Explain</summary>
      <div className={styles.explainBody}>
        <p className={styles.rule}>
          <strong>Rule {item.actionRule}</strong>
          {rule ? ` matches ${conditionsOf(rule)}.` : null}
        </p>
        <p className={styles.note}>The first rule the labels match sets the action.</p>
        <dl className={styles.evidence}>
          <dt>Theme</dt>
          <dd>
            {THEME_LABELS[item.theme]} {formatEvidence(item.themeEvidence)}
          </dd>
          <dt>Sentiment</dt>
          <dd>
            {SENTIMENT_LABELS[item.sentiment]} {formatEvidence(item.sentimentEvidence)}
          </dd>
          <dt>Urgency</dt>
          <dd>
            {URGENCY_LABELS[item.urgency]} {formatEvidence(item.urgencyEvidence)}
          </dd>
        </dl>
      </div>
    </details>
  );
}
