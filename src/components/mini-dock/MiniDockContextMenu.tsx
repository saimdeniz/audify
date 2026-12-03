import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AudioLines,
  Copy,
  ExternalLink,
  FileCheck2,
  FolderOpen,
  Folders,
  Inbox,
  Layers,
  Star,
} from "lucide-react";
import { DEFAULT_SHORTCUTS } from "../../constants/shortcuts";
import { Z_INDEX } from "../../constants/zIndex";
import { useSampleStore } from "../../store/useSampleStore";
import { SampleItem } from "../../types";
import { getParentDirectoryPath } from "../../utils/clipboard";
import { formatShortcutDisplay } from "../../utils/shortcuts";
import {
  handleContextMenuKeyDown,
  MenuItem,
  SubmenuTriggerItem,
} from "../common/MenuItem";
import {
  fetchSampleRenameHistory,
  SampleRenameHistoryItem,
} from "../common/RenameHistoryList";
import {
  MiniDockFileOpsSection,
  MiniDockOrganizeSection,
} from "./MiniDockContextSections";
import {
  MiniDockContextSubmenu,
  MiniDockSubmenuAnchor,
  MiniDockSubmenuKind,
} from "./MiniDockContextSubmenu";

export interface MiniContextMenuState {
  sample: SampleItem;
  x: number;
  y: number;
}

interface MiniDockContextMenuProps {
  menu: MiniContextMenuState;
  onClose: () => void;
}

export const MiniDockContextMenu: React.FC<MiniDockContextMenuProps> = ({
  menu,
  onClose,
}) => {
  const selectedSampleIds = useSampleStore((s) => s.selectedSampleIds);
  const selectedCollectionId = useSampleStore((s) => s.selectedCollectionId);
  const isSmartCollectionActive = useSampleStore(
    (s) =>
      s.selectedCollectionId !== null &&
      Boolean(
        s.collections
          .find((c) => c.id === s.selectedCollectionId)
          ?.smart_query?.trim()
      )
  );
  const enableLicensesSystem = useSampleStore((s) => s.enableLicensesSystem);
  const enableAdvancedFileOps = useSampleStore((s) => s.enableAdvancedFileOps);
  const binFilterActive = useSampleStore((s) => s.binFilterActive);
  const trashFilterActive = useSampleStore((s) => s.trashFilterActive);
  const aiModelReady = useSampleStore((s) => s.aiModelStatus?.ready ?? false);
  const shortcuts = useSampleStore((s) => s.shortcuts);
  const collections = useSampleStore((s) => s.collections);
  const samples = useSampleStore((s) => s.samples);
  const tags = useSampleStore((s) => s.tags);
  const genres = useSampleStore((s) => s.genres);

  const toggleFavorite = useSampleStore((s) => s.toggleFavorite);
  const toggleFavoritesBatch = useSampleStore((s) => s.toggleFavoritesBatch);
  const addSamplesToBin = useSampleStore((s) => s.addSamplesToBin);
  const removeSamplesFromBin = useSampleStore((s) => s.removeSamplesFromBin);
  const sendSamplesToLayers = useSampleStore((s) => s.sendSamplesToLayers);
  const findSimilarSamples = useSampleStore((s) => s.findSimilarSamples);
  const addSamplesToCollectionBatch = useSampleStore(
    (s) => s.addSamplesToCollectionBatch
  );
  const removeSamplesFromCollection = useSampleStore(
    (s) => s.removeSamplesFromCollection
  );
  const copyAttributionForSamples = useSampleStore(
    (s) => s.copyAttributionForSamples
  );
  const copySamplePaths = useSampleStore((s) => s.copySamplePaths);
  const copySampleFolderPaths = useSampleStore((s) => s.copySampleFolderPaths);
  const showInFolder = useSampleStore((s) => s.showInFolder);
  const openBatchRenameModal = useSampleStore((s) => s.openBatchRenameModal);
  const requestMoveSamplesToTrash = useSampleStore(
    (s) => s.requestMoveSamplesToTrash
  );
  const restoreSamplesFromTrash = useSampleStore(
    (s) => s.restoreSamplesFromTrash
  );
  const emptyAudifyTrash = useSampleStore((s) => s.emptyAudifyTrash);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const closeSubTimerRef = useRef<number | null>(null);
  const [subAnchor, setSubAnchor] = useState<MiniDockSubmenuAnchor | null>(
    null
  );
  const [renameHistoryItems, setRenameHistoryItems] = useState<
    SampleRenameHistoryItem[]
  >(() =>
    menu.sample.previous_file_name
      ? [{ name: menu.sample.previous_file_name, created_at: "" }]
      : []
  );
  const [pos, setPos] = useState<{ x: number; y: number }>({
    x: menu.x,
    y: menu.y,
  });

  useEffect(() => {
    if (trashFilterActive || selectedSampleIds.length > 1 || menu.sample.id <= 0) {
      return;
    }
    let alive = true;
    void fetchSampleRenameHistory(menu.sample.id, 10).then((rows) => {
      if (!alive) return;
      if (rows.length > 0) setRenameHistoryItems(rows);
      else if (menu.sample.previous_file_name) {
        setRenameHistoryItems([
          { name: menu.sample.previous_file_name, created_at: "" },
        ]);
      } else {
        setRenameHistoryItems([]);
      }
    });
    return () => {
      alive = false;
    };
  }, [menu.sample.id, menu.sample.previous_file_name, trashFilterActive, selectedSampleIds.length]);

  const cancelSubClose = () => {
    if (closeSubTimerRef.current !== null) {
      window.clearTimeout(closeSubTimerRef.current);
      closeSubTimerRef.current = null;
    }
  };

  const scheduleSubClose = () => {
    cancelSubClose();
    closeSubTimerRef.current = window.setTimeout(() => {
      setSubAnchor(null);
      closeSubTimerRef.current = null;
    }, 140);
  };

  useEffect(() => () => cancelSubClose(), []);

  useEffect(() => {
    menuRef.current?.focus();
    setSubAnchor(null);
  }, [menu.sample.id, menu.x, menu.y]);

  const manualCollections = collections.filter((c) => !c.smart_query?.trim());

  useLayoutEffect(() => {
    const el = menuRef.current;
    const margin = 6;
    const menuWidth = Math.min(
      el?.offsetWidth || 236,
      Math.max(140, window.innerWidth - margin * 2)
    );
    const menuHeight = el?.offsetHeight || 220;
    const clampedX = Math.max(
      margin,
      Math.min(menu.x, window.innerWidth - menuWidth - margin)
    );
    const clampedY = Math.max(
      margin,
      Math.min(menu.y, window.innerHeight - menuHeight - margin)
    );
    setPos({ x: clampedX, y: clampedY });
  }, [menu.x, menu.y, menu.sample.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        if (subAnchor) {
          setSubAnchor(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose, subAnchor]);

  const openSubmenu = (
    kind: MiniDockSubmenuKind,
    triggerEl: HTMLElement | null
  ) => {
    cancelSubClose();
    const menuEl = menuRef.current;
    if (!menuEl || !triggerEl) return;
    const mRect = menuEl.getBoundingClientRect();
    const rRect = triggerEl.getBoundingClientRect();
    setSubAnchor({
      kind,
      menuRect: {
        left: mRect.left,
        right: mRect.right,
        top: mRect.top,
        bottom: mRect.bottom,
      },
      rowTop: rRect.top,
    });
  };

  const clearSubmenuNow = () => {
    cancelSubClose();
    setSubAnchor(null);
  };

  const targetIds = useMemo(
    () => (selectedSampleIds.length > 1 ? selectedSampleIds : [menu.sample.id]),
    [selectedSampleIds, menu.sample.id]
  );
  const isMulti = targetIds.length > 1;
  const activeMenuSample = useMemo(
    () => samples.find((s) => s.id === menu.sample.id) ?? menu.sample,
    [samples, menu.sample]
  );
  const targetSamplesList = useMemo(() => {
    if (!isMulti) return [activeMenuSample];
    const targetSet = new Set(targetIds);
    const matched = samples.filter((s) => targetSet.has(s.id));
    return matched.length > 0 ? matched : [activeMenuSample];
  }, [isMulti, targetIds, samples, activeMenuSample]);
  const allTargetsAreFavorites = useMemo(
    () =>
      targetSamplesList.length > 0 &&
      targetSamplesList.every((s) => s.is_favorite),
    [targetSamplesList]
  );
  const uniqueFolderCount = useMemo(() => {
    const folders = new Set<string>();
    for (const s of targetSamplesList) {
      const folder = (
        s.folder_path?.trim() || getParentDirectoryPath(s.file_path)
      ).toLowerCase();
      if (folder) folders.add(folder);
    }
    return folders.size;
  }, [targetSamplesList]);

  const fmtKey = (k: keyof typeof DEFAULT_SHORTCUTS) =>
    formatShortcutDisplay(shortcuts[k] ?? DEFAULT_SHORTCUTS[k] ?? "", {
      compact: true,
    });
  const addToBinShortcutLabel = binFilterActive ? "Del" : fmtKey("addToBin");
  const openTagShortcutLabel = fmtKey("openTagPicker");
  const openGenreShortcutLabel = fmtKey("openGenrePicker");
  const favShortcutLabel = fmtKey("toggleFavorite");
  const copyPathShortcutLabel = fmtKey("copyFilePath");
  const copyFolderShortcutLabel = fmtKey("copyFolderPath");
  const showInFolderShortcutLabel = fmtKey("showInFolder");
  const findSimilarShortcutLabel = fmtKey("findSimilar");
  const removeCollectionShortcutLabel = fmtKey("removeFromCollection");

  const handleAddToLayer = (mode: "current" | "new") => {
    onClose();
    void sendSamplesToLayers(targetSamplesList, mode);
  };

  return (
    <>
      {createPortal(
        <div
          ref={menuRef}
          tabIndex={-1}
          role="menu"
          aria-label="Sample actions"
          data-context-menu-portal="true"
          data-mica-overlay="true"
          style={{ top: pos.y, left: pos.x, zIndex: Z_INDEX.floatingMenu }}
          onClick={(e) => e.stopPropagation()}
          onKeyDown={handleContextMenuKeyDown}
          className="fixed w-[236px] max-w-[calc(100vw-12px)] max-h-[82vh] overflow-y-auto bg-surface-2 border border-line-strong rounded-md py-1 text-[11.5px] text-fg font-sans shadow-2xl outline-none select-none"
        >
          <div className="px-2.5 py-1 border-b border-line text-[10px] font-mono text-accent-fg truncate">
            {isMulti
              ? `${targetIds.length} samples selected`
              : activeMenuSample.file_name}
          </div>

          {/* 1. Workspace Actions (matches SampleContextMenu order) */}
          <MenuItem
            tone="accent"
            compactHeight
            icon={<Inbox className="w-3.5 h-3.5 text-accent-fg" />}
            label={
              binFilterActive
                ? isMulti
                  ? `Remove ${targetIds.length} from Bin`
                  : "Remove from Bin"
                : isMulti
                ? `Add ${targetIds.length} to Bin`
                : "Add to Bin"
            }
            rightSlot={
              addToBinShortcutLabel ? (
                <span className="font-mono text-[9.5px] text-fg-3 ml-1">
                  {addToBinShortcutLabel}
                </span>
              ) : undefined
            }
            onMouseEnter={clearSubmenuNow}
            onClick={() => {
              if (binFilterActive) {
                removeSamplesFromBin(targetIds);
              } else {
                addSamplesToBin(targetIds);
              }
              onClose();
            }}
          />

          {!trashFilterActive && activeMenuSample.id > 0 && (
            <div
              onClick={(e) => openSubmenu("layers", e.currentTarget)}
              onMouseEnter={(e) => openSubmenu("layers", e.currentTarget)}
              onMouseLeave={scheduleSubClose}
            >
              <SubmenuTriggerItem
                isOpen={subAnchor?.kind === "layers"}
                onOpen={() => {}}
                icon={<Layers className="w-3.5 h-3.5 text-accent-fg shrink-0" />}
                label={isMulti ? `Layers (${targetIds.length})` : "Layers"}
              />
            </div>
          )}

          {enableLicensesSystem && (
            <MenuItem
              tone="accent"
              compactHeight
              icon={<FileCheck2 className="w-3.5 h-3.5 text-accent-fg" />}
              label={
                <span className="font-medium">
                  {isMulti
                    ? `Copy Credits (${targetIds.length})`
                    : "Copy Credits"}
                </span>
              }
              rightSlot={
                <span className="font-mono text-[9.5px] text-fg-3 ml-1">
                  Ctrl+Shift+C
                </span>
              }
              onMouseEnter={clearSubmenuNow}
              onClick={() => {
                void copyAttributionForSamples(targetSamplesList);
                onClose();
              }}
            />
          )}

          {/* 2. Organize Actions */}
          <MiniDockOrganizeSection
            trashFilterActive={trashFilterActive}
            isMulti={isMulti}
            targetIds={targetIds}
            hasManualCollections={manualCollections.length > 0}
            hasTags={tags.length > 0}
            hasGenres={genres.length > 0}
            selectedCollectionId={selectedCollectionId}
            isSmartCollectionActive={isSmartCollectionActive}
            openTagShortcutLabel={openTagShortcutLabel}
            openGenreShortcutLabel={openGenreShortcutLabel}
            removeCollectionShortcutLabel={removeCollectionShortcutLabel}
            subAnchor={subAnchor}
            openSubmenu={openSubmenu}
            scheduleSubClose={scheduleSubClose}
            clearSubmenuNow={clearSubmenuNow}
            onRemoveFromCollection={async (colId, ids) => {
              onClose();
              await removeSamplesFromCollection(colId, ids);
            }}
          />

          <div className="my-1 border-t border-line" />

          {/* 3. Favorites & File / Folder Path Actions */}
          <MenuItem
            tone="accent"
            compactHeight
            icon={
              <Star
                className={`w-3.5 h-3.5 text-accent-fg ${
                  (!isMulti && activeMenuSample.is_favorite) ||
                  (isMulti && allTargetsAreFavorites)
                    ? "fill-current"
                    : ""
                }`}
              />
            }
            label={
              isMulti
                ? allTargetsAreFavorites
                  ? "Unfavorite Selected"
                  : "Favorite Selected"
                : activeMenuSample.is_favorite
                ? "Remove from Favorites"
                : "Add to Favorites"
            }
            rightSlot={
              favShortcutLabel ? (
                <span className="font-mono text-[9.5px] text-fg-3 ml-1">
                  {favShortcutLabel}
                </span>
              ) : undefined
            }
            onMouseEnter={clearSubmenuNow}
            onClick={async () => {
              if (isMulti) {
                await toggleFavoritesBatch(targetIds, !allTargetsAreFavorites);
              } else {
                await toggleFavorite(activeMenuSample.id);
              }
              onClose();
            }}
          />

          <MenuItem
            tone="accent"
            compactHeight
            icon={<Copy className="w-3.5 h-3.5 text-accent-fg" />}
            label={
              isMulti
                ? `Copy File Paths (${targetIds.length})`
                : "Copy File Path"
            }
            rightSlot={
              copyPathShortcutLabel ? (
                <span className="font-mono text-[9.5px] text-fg-3 ml-1">
                  {copyPathShortcutLabel}
                </span>
              ) : undefined
            }
            onMouseEnter={clearSubmenuNow}
            onClick={() => {
              onClose();
              void copySamplePaths(targetSamplesList);
            }}
          />

          <MenuItem
            tone="accent"
            compactHeight
            icon={<Folders className="w-3.5 h-3.5 text-accent-fg" />}
            label={
              uniqueFolderCount > 1
                ? `Copy Folder Paths (${uniqueFolderCount})`
                : "Copy Folder Path"
            }
            rightSlot={
              copyFolderShortcutLabel ? (
                <span className="font-mono text-[9.5px] text-fg-3 ml-1">
                  {copyFolderShortcutLabel}
                </span>
              ) : undefined
            }
            onMouseEnter={clearSubmenuNow}
            onClick={() => {
              onClose();
              void copySampleFolderPaths(targetSamplesList);
            }}
          />

          <MenuItem
            tone="accent"
            compactHeight
            icon={<FolderOpen className="w-3.5 h-3.5 text-accent-fg" />}
            label="Show in Explorer"
            rightSlot={
              showInFolderShortcutLabel ? (
                <span className="font-mono text-[9.5px] text-fg-3 ml-1">
                  {showInFolderShortcutLabel}
                </span>
              ) : (
                <ExternalLink className="w-3 h-3 text-fg-3" />
              )
            }
            onMouseEnter={clearSubmenuNow}
            onClick={() => {
              const path = activeMenuSample.file_path;
              onClose();
              void showInFolder(path);
            }}
          />

          {/* 4. Compact AI Action (Option 1A — aligned with SampleContextMenu) */}
          {!trashFilterActive && activeMenuSample.id > 0 && !isMulti && (
            <>
              <div className="my-1 border-t border-line" />
              <MenuItem
                tone="accent"
                compactHeight
                icon={<AudioLines className="w-3.5 h-3.5 text-accent-fg" />}
                label="Find Similar Sounds"
                rightSlot={
                  !aiModelReady ? (
                    <span className="font-mono text-[9px] text-fg-3">
                      Setup
                    </span>
                  ) : (
                    <span className="font-mono text-[9.5px] text-fg-3 ml-1">
                      {findSimilarShortcutLabel}
                    </span>
                  )
                }
                title={
                  aiModelReady
                    ? "Find acoustically similar sounds in this library/folder"
                    : "Requires local YAMNet AI model setup in Settings → AI"
                }
                onMouseEnter={clearSubmenuNow}
                onClick={() => {
                  const sample = activeMenuSample;
                  onClose();
                  void findSimilarSamples(sample);
                }}
              />
            </>
          )}

          <MiniDockFileOpsSection
            trashFilterActive={trashFilterActive}
            enableAdvancedFileOps={enableAdvancedFileOps}
            targetIds={targetIds}
            activeSampleId={activeMenuSample.id}
            renameHistoryItems={renameHistoryItems}
            subAnchor={subAnchor}
            openSubmenu={openSubmenu}
            scheduleSubClose={scheduleSubClose}
            clearSubmenuNow={clearSubmenuNow}
            onClose={onClose}
            onRestoreFromTrash={restoreSamplesFromTrash}
            onEmptyTrash={emptyAudifyTrash}
            onOpenRename={openBatchRenameModal}
            onMoveToTrash={requestMoveSamplesToTrash}
          />
        </div>,
        document.body
      )}

      {subAnchor && (
        <MiniDockContextSubmenu
          anchor={subAnchor}
          sample={menu.sample}
          targetIds={targetIds}
          samples={samples}
          manualCollections={manualCollections}
          renameHistoryItems={renameHistoryItems}
          onCloseAll={onClose}
          onMouseEnter={cancelSubClose}
          onMouseLeave={scheduleSubClose}
          onAddToLayer={handleAddToLayer}
          onAddToCollection={(colId) => {
            void addSamplesToCollectionBatch(colId, targetIds);
            onClose();
          }}
        />
      )}
    </>
  );
};
