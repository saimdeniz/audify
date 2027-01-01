import { SUPPORTED_AUDIO_EXTENSIONS } from "../../constants/audioFormats";
import type { ParsedSearchQuery, SearchCandidateTerm } from "./queryParser";

export const SUPPORTED_AUDIO_EXT_SET: ReadonlySet<string> = new Set(
  SUPPORTED_AUDIO_EXTENSIONS
);

export interface DottedAudioExtensionMatch {
  stemPart: string;
  ext: string;
  isPrefix: boolean;
}

/**
 * Splits dotted audio filenames such as `growling-bear-379127.mp3`, `say1.wav`,
 * standalone `.mp3`, trailing `say1.`, or mid-typing partial extensions (`say1.wa`)
 * while leaving numeric version dots (`kick_v1.2`) untouched.
 */
export function splitDottedAudioExtension(
  foldedToken: string
): DottedAudioExtensionMatch | null {
  const dotIdx = foldedToken.lastIndexOf(".");
  if (dotIdx < 0) return null;
  const extPart = foldedToken.slice(dotIdx + 1);
  const stemPart = foldedToken.slice(0, dotIdx);
  if (!extPart) {
    return stemPart ? { stemPart, ext: "", isPrefix: false } : null;
  }
  if (SUPPORTED_AUDIO_EXT_SET.has(extPart)) {
    return { stemPart, ext: extPart, isPrefix: false };
  }
  if (
    stemPart.length > 0 &&
    /^[a-z][a-z0-9]{0,2}$/.test(extPart) &&
    SUPPORTED_AUDIO_EXTENSIONS.some((e) => e.startsWith(extPart))
  ) {
    return { stemPart, ext: extPart, isPrefix: true };
  }
  return null;
}

export function applyDottedAudioExtensionToken(
  extSplit: DottedAudioExtensionMatch,
  result: ParsedSearchQuery,
  mergeNextWithOr: boolean,
  nextIsOr: boolean,
  pushPositiveCandidate: (cand: SearchCandidateTerm) => void
): boolean {
  if (!extSplit.stemPart) {
    if (extSplit.ext && !extSplit.isPrefix) {
      result.extTerms.push(extSplit.ext);
    }
    return false;
  }

  const stemTokens = extSplit.stemPart
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 0);
  if (stemTokens.length === 0) {
    if (extSplit.ext && !extSplit.isPrefix) {
      result.extTerms.push(extSplit.ext);
    }
    return false;
  }

  if (extSplit.ext && (mergeNextWithOr || nextIsOr)) {
    pushPositiveCandidate({
      value: stemTokens.join(" "),
      isPhrase: stemTokens.length > 1,
      fileExt: extSplit.ext,
      fileExtPrefix: extSplit.isPrefix,
    });
    return false;
  }

  if (extSplit.ext && !extSplit.isPrefix) {
    result.extTerms.push(extSplit.ext);
  }
  if (mergeNextWithOr && stemTokens.length > 1) {
    pushPositiveCandidate({
      value: stemTokens.join(" "),
      isPhrase: true,
    });
  } else {
    for (const st of stemTokens) {
      pushPositiveCandidate({ value: st, isPhrase: false });
    }
  }

  // Mid-typing extension prefix (e.g. `growling-bear.mp`, `say1.w`) matches either extension prefix OR stem token
  if (extSplit.ext && extSplit.isPrefix) {
    result.positiveOrGroups.push([
      { value: extSplit.ext, isPhrase: false },
      {
        value: "",
        isPhrase: false,
        fileExt: extSplit.ext,
        fileExtPrefix: true,
      },
    ]);
  }
  return false;
}
