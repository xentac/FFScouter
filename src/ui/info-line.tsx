import { check_key_status } from "@utils/check_key";
import {
  extract_bs_estimate_human,
  extract_last_updated,
  extract_source,
} from "@utils/estimate";
import { ffscouter } from "@utils/ffscouter";
import logger from "@utils/logger";
import {
  format_compact_age,
  format_difficulty_text,
  format_ff_score,
  format_top_stats,
  get_contrast_color,
  get_ff_colour,
  get_source_marker,
} from "@utils/strings";
import type { FFData, FFDataComplete, PlayerId } from "@utils/types";
import { useEffect, useState } from "react";
import {
  EstimateExplainerCard,
  ExplainerGlyphButton,
} from "./estimate-explainer";
import styles from "./info-line.module.css";
import { SourceMarkerIcon } from "./source-marker-icon";

const log = logger.child("ui");

const PREMIUM_UPGRADE_URL = "https://ffscouter.com/premium";

type Props = {
  playerId: PlayerId;
  // Opts in to the Estimate-Age Explainer. Profile page only (issue #21) —
  // the attack page shares this component and keeps the plain line.
  showExplainer?: boolean;
};

export function FFHeaderLine({ playerId, showExplainer = false }: Props) {
  const [data, setData] = useState<FFData | null>(null);
  const [isPremium, setIsPremium] = useState<boolean | null>(null);
  const [premiumLoading, setPremiumLoading] = useState(false);
  const [explainerOpen, setExplainerOpen] = useState(false);
  const toggleExplainer = () => setExplainerOpen((open) => !open);

  useEffect(() => {
    let cancelled = false;
    ffscouter
      .get(playerId)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err: unknown) => {
        log.error(err);
      });
    return () => {
      cancelled = true;
    };
  }, [playerId]);

  useEffect(() => {
    if (!data) return;
    setPremiumLoading(true);
    let cancelled = false;
    check_key_status
      .is_premium()
      .then((premium) => {
        if (!cancelled) setIsPremium(premium);
      })
      .catch((err: unknown) => {
        log.error(err);
      })
      .finally(() => {
        if (!cancelled) setPremiumLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data]);

  if (data === null) {
    return (
      <>
        <span className={styles["ffscouter-info-line__label"]}>FFS:</span>
        <span style={{ fontStyle: "italic" }}>Loading...</span>
      </>
    );
  }

  if (data.no_data) {
    return (
      <>
        <span className={styles["ffscouter-info-line__label"]}>FFS:</span>
        <span
          className={styles["ffscouter-info-line__badge"]}
          style={{ background: "#444", color: "#fff" }}
        >
          No data
        </span>
        {showExplainer && (
          <>
            <ExplainerGlyphButton
              open={explainerOpen}
              onToggle={toggleExplainer}
            />
            {explainerOpen && (
              <EstimateExplainerCard
                data={null}
                onClose={() => setExplainerOpen(false)}
              />
            )}
          </>
        )}
      </>
    );
  }

  return (
    <EstimateLine
      data={data}
      showUpgrade={
        !premiumLoading &&
        isPremium === false &&
        data.premium_insights_available
      }
      showExplainer={showExplainer}
      explainerOpen={explainerOpen}
      onToggleExplainer={toggleExplainer}
      onCloseExplainer={() => setExplainerOpen(false)}
    />
  );
}

type EstimateLineProps = {
  data: FFDataComplete;
  showUpgrade: boolean;
  showExplainer: boolean;
  explainerOpen: boolean;
  onToggleExplainer: () => void;
  onCloseExplainer: () => void;
};

function EstimateLine({
  data,
  showUpgrade,
  showExplainer,
  explainerOpen,
  onToggleExplainer,
  onCloseExplainer,
}: EstimateLineProps) {
  const age = format_compact_age(extract_last_updated(data));
  const topStats = data.distribution
    ? format_top_stats(data.distribution, age)
    : "";
  const backgroundColor = get_ff_colour(data);
  const textColor = get_contrast_color(backgroundColor);
  const sourceMarker = get_source_marker(extract_source(data));
  const segment = styles["ffscouter-info-line__segment"];
  // With the explainer on, the age is one of the two card triggers (the other
  // is the glyph). Under a day old there is no age, so the glyph is the sole
  // trigger.
  const ageNode = showExplainer ? (
    <button
      type="button"
      className={styles["ffscouter-info-line__freshness-trigger"]}
      aria-expanded={explainerOpen}
      onClick={onToggleExplainer}
    >
      {age}
    </button>
  ) : (
    age
  );
  const glyph = showExplainer && (
    <ExplainerGlyphButton open={explainerOpen} onToggle={onToggleExplainer} />
  );

  // Each segment keeps its trailing dash, and the last one keeps the glyph, so
  // a narrow screen wraps the line only between segments.
  return (
    <>
      <span className={segment}>
        <span className={styles["ffscouter-info-line__label"]}>FFS:</span>
        <span
          className={styles["ffscouter-info-line__badge"]}
          style={{ background: backgroundColor, color: textColor }}
          title={format_difficulty_text(data)}
        >
          {format_ff_score(data)}
        </span>
        {" -"}
      </span>{" "}
      <span className={segment}>
        {extract_bs_estimate_human(data).toUpperCase()}
        {sourceMarker && <SourceMarkerIcon marker={sourceMarker} />}
        {!topStats && (age ? " -" : glyph)}
      </span>
      {topStats && (
        <>
          {" "}
          <span className={segment}>
            ({topStats}){age ? " -" : glyph}
          </span>
        </>
      )}
      {age && (
        <>
          {" "}
          <span className={segment}>
            {ageNode}
            {glyph}
          </span>
        </>
      )}
      {!topStats && showUpgrade && (
        <span className={styles["ffscouter-info-line__premium-upgrade"]}>
          <a
            href={PREMIUM_UPGRADE_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontWeight: "bold", textDecoration: "underline" }}
          >
            Premium Data Available - Upgrade To View
          </a>
        </span>
      )}
      {showExplainer && explainerOpen && (
        <EstimateExplainerCard data={data} onClose={onCloseExplainer} />
      )}
    </>
  );
}
