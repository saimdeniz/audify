import React, { useEffect, useMemo, useRef, useState } from "react";
import { FileCheck2, MinusCircle, Trash2 } from "lucide-react";
import { useSampleStore } from "../../store/useSampleStore";
import { generateBatchAttributionCredits } from "../../utils/format";
import { EMPTY_SAMPLES, resolveSamplesByIds } from "../../utils/sampleLookup";

const CLEAR_ARM_GUARD_MS = 300;
const CLEAR_ARM_TIMEOUT_MS = 3500;

interface SessionBinGeneralControlsProps {
  compact?: boolean;
}

/**
 * Contextual Session Bin actions rendered dynamically on row 2 of
 * Filters -> Tools whenever `binFilterActive` is enabled.
 */
export const SessionBinGeneralControls: React.FC<
  SessionBinGeneralControlsProps
> = ({ compact = false }) => {
  const binSampleIds = useSampleStore((s) => s.binSampleIds);
  const profilePoolLength = useSampleStore((s) => s.allProfileSamples.length);
  const rawSamplesLength = useSampleStore((s) => s.rawSamples.length);
  const binSamples = useMemo(() => {
    if (
      binSampleIds.length === 0 ||
      (profilePoolLength === 0 && rawSamplesLength === 0)
    ) {
      return EMPTY_SAMPLES;
    }
    const st = useSampleStore.getState();
    return resolveSamplesByIds(
      binSampleIds,
      st.allProfileSamples.length > 0 ? st.allProfileSamples : st.rawSamples
    );
  }, [binSampleIds, profilePoolLength, rawSamplesLength]);
  const selectedSampleIds = useSampleStore((s) => s.selectedSampleIds);
  const enableLicensesSystem = useSampleStore((s) => s.enableLicensesSystem);
  const licenseGroups = useSampleStore((s) => s.licenseGroups);

  const copyAttributionForSamples = useSampleStore(
    (s) => s.copyAttributionForSamples
  );
  const removeSamplesFromBin = useSampleStore((s) => s.removeSamplesFromBin);
  const clearBin = useSampleStore((s) => s.clearBin);

  const [confirmClearArmed, setConfirmClearArmed] = useState(false);
  const [creditsCopiedFlash, setCreditsCopiedFlash] = useState(false);
  const copyFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearBtnRef = useRef<HTMLButtonElement>(null);
  const clearArmedAtRef = useRef<number>(0);
  const isClearArmed = confirmClearArmed && binSamples.length > 0;

  useEffect(() => {
    return () => {
      if (copyFlashTimerRef.current) {
        clearTimeout(copyFlashTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (binSamples.length === 0 && confirmClearArmed) {
      setConfirmClearArmed(false);
    }
  }, [binSamples.length, confirmClearArmed]);

  useEffect(() => {
    if (!isClearArmed) return;
    const timeoutId = window.setTimeout(() => {
      setConfirmClearArmed(false);
    }, CLEAR_ARM_TIMEOUT_MS);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setConfirmClearArmed(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        clearBtnRef.current &&
        e.target instanceof Node &&
        !clearBtnRef.current.contains(e.target)
      ) {
        setConfirmClearArmed(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("mousedown", onPointerDown, true);
    return () => {
      window.clearTimeout(timeoutId);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("mousedown", onPointerDown, true);
    };
  }, [isClearArmed]);

  const binCredits = useMemo(
    () =>
      enableLicensesSystem && binSamples.length > 0
        ? generateBatchAttributionCredits(binSamples, licenseGroups)
        : null,
    [enableLicensesSystem, binSamples, licenseGroups]
  );

  const selectedBinIds = useMemo(() => {
    if (selectedSampleIds.length === 0 || binSamples.length === 0) return [];
    const binSet = new Set(binSamples.map((s) => s.id));
    return selectedSampleIds.filter((id) => binSet.has(id));
  }, [selectedSampleIds, binSamples]);

  const handleCopyCredits = () => {
    void copyAttributionForSamples(binSamples);
    setCreditsCopiedFlash(true);
    if (copyFlashTimerRef.current) {
      clearTimeout(copyFlashTimerRef.current);
    }
    copyFlashTimerRef.current = setTimeout(() => {
      copyFlashTimerRef.current = null;
      setCreditsCopiedFlash(false);
    }, 1200);
  };

  const handleClearBinClick = () => {
    if (binSamples.length === 0) return;
    if (!isClearArmed) {
      clearArmedAtRef.current = Date.now();
      setConfirmClearArmed(true);
      return;
    }
    if (Date.now() - clearArmedAtRef.current < CLEAR_ARM_GUARD_MS) {
      return;
    }
    setConfirmClearArmed(false);
    clearBin();
  };

  const btnSizeClass = compact
    ? "h-[22px] px-1.5 text-[10px]"
    : "h-[24px] px-2 text-[10.5px]";

  return (
    <div
      className={`border-t border-line flex flex-1 flex-wrap items-start justify-between w-full ${
        compact ? "pt-1.5 mt-0.5 gap-1" : "pt-2 mt-0.5 gap-1.5"
      }`}
    >
      <div
        className={`flex items-center flex-wrap ${
          compact ? "gap-1" : "gap-1.5"
        }`}
      >
        {enableLicensesSystem && (
          <button
            type="button"
            onClick={handleCopyCredits}
            disabled={binSamples.length === 0}
            className={`${btnSizeClass} rounded-[3px] border font-mono font-medium inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-40 disabled:pointer-events-none shrink-0 ${
              creditsCopiedFlash
                ? "bg-accent-soft border-accent text-accent-fg"
                : "bg-surface-3 border-line text-fg-2 hover:text-fg hover:border-line-strong"
            }`}
            title={
              binCredits
                ? `Copy all credits (${binCredits.matchedSampleCount} matched • ${binCredits.artistCount} artist${
                    binCredits.artistCount === 1 ? "" : "s"
                  })`
                : "Copy all credits"
            }
          >
            <FileCheck2 className="w-3 h-3 shrink-0" />
            <span>
              {creditsCopiedFlash
                ? "Copied"
                : compact
                ? "Credits"
                : "Copy Credits"}
            </span>
          </button>
        )}

        {selectedBinIds.length > 0 && (
          <button
            type="button"
            onClick={() => removeSamplesFromBin(selectedBinIds)}
            className={`${btnSizeClass} rounded-[3px] bg-surface-3 border border-line hover:bg-accent-soft hover:border-accent text-fg-2 hover:text-accent-fg font-mono font-medium inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0`}
            title="Remove selected track(s) from Session Bin (Del)"
          >
            <MinusCircle className="w-3 h-3 shrink-0" />
            <span>Remove ({selectedBinIds.length})</span>
          </button>
        )}

        <button
          ref={clearBtnRef}
          type="button"
          onClick={handleClearBinClick}
          disabled={binSamples.length === 0}
          className={`${btnSizeClass} rounded-[3px] border font-mono inline-flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-40 disabled:pointer-events-none shrink-0 ${
            isClearArmed
              ? "bg-accent-soft border-accent text-accent-fg font-semibold"
              : "bg-surface-3 border-line hover:bg-accent-soft hover:border-accent text-fg-2 hover:text-accent-fg font-medium"
          }`}
          title={
            isClearArmed
              ? "Click again to clear Session Bin (files on disk are not touched; Esc to cancel)"
              : "Clear all tracks from Session Bin (files on disk are not touched)"
          }
        >
          <Trash2 className="w-3 h-3 shrink-0" />
          <span>
            {isClearArmed
              ? compact
                ? `Clear ${binSamples.length}?`
                : `Clear ${binSamples.length.toLocaleString()} ${
                    binSamples.length === 1 ? "track" : "tracks"
                  }?`
              : "Clear Bin"}
          </span>
        </button>
      </div>

      {!compact && (
        <div className="ml-auto self-end flex items-center font-mono text-[10px] shrink-0">
          <span className="text-fg-3 truncate">
            {binSamples.length === 0
              ? "Drag tracks onto Inbox icon or press B to collect"
              : `${binSamples.length.toLocaleString()} ${
                  binSamples.length === 1 ? "track" : "tracks"
                } in Session Bin · Del removes selected`}
          </span>
        </div>
      )}
    </div>
  );
};
