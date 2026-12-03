import React from "react";
import {
  ArchiveRestore,
  Hash,
  History,
  LayoutGrid,
  Music,
  Pencil,
  Trash2,
} from "lucide-react";
import { MenuItem, SubmenuTriggerItem } from "../common/MenuItem";
import type { SampleRenameHistoryItem } from "../common/RenameHistoryList";
import type { MiniDockSubmenuAnchor, MiniDockSubmenuKind } from "./MiniDockContextSubmenu";

interface MiniDockOrganizeSectionProps {
  trashFilterActive: boolean;
  isMulti: boolean;
  targetIds: number[];
  hasManualCollections: boolean;
  hasTags: boolean;
  hasGenres: boolean;
  selectedCollectionId: number | null;
  isSmartCollectionActive: boolean;
  openTagShortcutLabel: string;
  openGenreShortcutLabel: string;
  removeCollectionShortcutLabel: string;
  subAnchor: MiniDockSubmenuAnchor | null;
  openSubmenu: (kind: MiniDockSubmenuKind, el: HTMLElement | null) => void;
  scheduleSubClose: () => void;
  clearSubmenuNow: () => void;
  onRemoveFromCollection: (collectionId: number, ids: number[]) => Promise<void>;
}

export const MiniDockOrganizeSection: React.FC<MiniDockOrganizeSectionProps> = ({
  trashFilterActive,
  isMulti,
  targetIds,
  hasManualCollections,
  hasTags,
  hasGenres,
  selectedCollectionId,
  isSmartCollectionActive,
  openTagShortcutLabel,
  openGenreShortcutLabel,
  removeCollectionShortcutLabel,
  subAnchor,
  openSubmenu,
  scheduleSubClose,
  clearSubmenuNow,
  onRemoveFromCollection,
}) => {
  const hasAny =
    (!trashFilterActive && (hasManualCollections || hasTags || hasGenres)) ||
    (selectedCollectionId !== null && !isSmartCollectionActive);

  if (!hasAny) return null;

  return (
    <>
      <div className="my-1 border-t border-line" />

      {!trashFilterActive && hasManualCollections && (
        <div
          onClick={(e) => openSubmenu("collection", e.currentTarget)}
          onMouseEnter={(e) => openSubmenu("collection", e.currentTarget)}
          onMouseLeave={scheduleSubClose}
        >
          <SubmenuTriggerItem
            isOpen={subAnchor?.kind === "collection"}
            onOpen={() => {}}
            icon={<LayoutGrid className="w-3.5 h-3.5 text-accent-fg shrink-0" />}
            label={
              isMulti
                ? `Add ${targetIds.length} to Collection`
                : "Add to Collection"
            }
          />
        </div>
      )}

      {!trashFilterActive && hasTags && (
        <div
          onClick={(e) => openSubmenu("tag", e.currentTarget)}
          onMouseEnter={(e) => openSubmenu("tag", e.currentTarget)}
          onMouseLeave={scheduleSubClose}
        >
          <SubmenuTriggerItem
            isOpen={subAnchor?.kind === "tag"}
            onOpen={() => {}}
            icon={<Hash className="w-3.5 h-3.5 text-accent-fg shrink-0" />}
            label={isMulti ? `Assign Tag (${targetIds.length})` : "Assign Tag"}
            rightSlot={
              openTagShortcutLabel ? (
                <span className="font-mono text-[9.5px] text-fg-3">
                  {openTagShortcutLabel}
                </span>
              ) : undefined
            }
          />
        </div>
      )}

      {!trashFilterActive && hasGenres && (
        <div
          onClick={(e) => openSubmenu("genre", e.currentTarget)}
          onMouseEnter={(e) => openSubmenu("genre", e.currentTarget)}
          onMouseLeave={scheduleSubClose}
        >
          <SubmenuTriggerItem
            isOpen={subAnchor?.kind === "genre"}
            onOpen={() => {}}
            icon={<Music className="w-3.5 h-3.5 text-accent-fg shrink-0" />}
            label={
              isMulti ? `Assign Genre (${targetIds.length})` : "Assign Genre"
            }
            rightSlot={
              openGenreShortcutLabel ? (
                <span className="font-mono text-[9.5px] text-fg-3">
                  {openGenreShortcutLabel}
                </span>
              ) : undefined
            }
          />
        </div>
      )}

      {selectedCollectionId !== null && !isSmartCollectionActive && (
        <MenuItem
          tone="accent"
          compactHeight
          icon={<Trash2 className="w-3.5 h-3.5 text-accent-fg" />}
          label={
            isMulti
              ? `Remove ${targetIds.length} from Collection`
              : "Remove from Collection"
          }
          rightSlot={
            removeCollectionShortcutLabel ? (
              <span className="font-mono text-[9.5px] text-fg-3 ml-1">
                {removeCollectionShortcutLabel}
              </span>
            ) : undefined
          }
          onMouseEnter={clearSubmenuNow}
          onClick={() => void onRemoveFromCollection(selectedCollectionId, targetIds)}
        />
      )}
    </>
  );
};

interface MiniDockFileOpsSectionProps {
  trashFilterActive: boolean;
  enableAdvancedFileOps: boolean;
  targetIds: number[];
  activeSampleId: number;
  renameHistoryItems: SampleRenameHistoryItem[];
  subAnchor: MiniDockSubmenuAnchor | null;
  openSubmenu: (kind: MiniDockSubmenuKind, el: HTMLElement | null) => void;
  scheduleSubClose: () => void;
  clearSubmenuNow: () => void;
  onClose: () => void;
  onRestoreFromTrash: (ids: number[]) => Promise<unknown>;
  onEmptyTrash: (ids: number[]) => Promise<unknown>;
  onOpenRename: (ids: number[]) => void;
  onMoveToTrash: (ids: number[]) => Promise<unknown>;
}

export const MiniDockFileOpsSection: React.FC<MiniDockFileOpsSectionProps> = ({
  trashFilterActive,
  enableAdvancedFileOps,
  targetIds,
  activeSampleId,
  renameHistoryItems,
  subAnchor,
  openSubmenu,
  scheduleSubClose,
  clearSubmenuNow,
  onClose,
  onRestoreFromTrash,
  onEmptyTrash,
  onOpenRename,
  onMoveToTrash,
}) => {
  if (trashFilterActive) {
    return (
      <>
        <div className="my-1 border-t border-line" />
        <MenuItem
          tone="accent"
          compactHeight
          icon={<ArchiveRestore className="w-3.5 h-3.5 text-accent-fg" />}
          label="Restore from Trash"
          onMouseEnter={clearSubmenuNow}
          onClick={() => {
            onClose();
            void onRestoreFromTrash(targetIds);
          }}
        />
        <MenuItem
          tone="accent"
          compactHeight
          icon={<Trash2 className="w-3.5 h-3.5 text-accent-fg" />}
          label="Send to Recycle Bin"
          onMouseEnter={clearSubmenuNow}
          onClick={() => {
            onClose();
            void onEmptyTrash(targetIds);
          }}
        />
      </>
    );
  }

  if (!enableAdvancedFileOps) return null;

  return (
    <>
      <div className="my-1 border-t border-line" />
      {targetIds.length > 1 ? (
        <MenuItem
          tone="accent"
          compactHeight
          icon={<Pencil className="w-3.5 h-3.5 text-accent-fg" />}
          label={`Batch Rename (${targetIds.length})...`}
          onMouseEnter={clearSubmenuNow}
          onClick={() => {
            const ids = [...targetIds];
            onClose();
            onOpenRename(ids);
          }}
        />
      ) : (
        <MenuItem
          tone="accent"
          compactHeight
          icon={<Pencil className="w-3.5 h-3.5 text-accent-fg" />}
          label="Rename File..."
          rightSlot={<span className="font-mono text-[9.5px] text-fg-3">F2</span>}
          onMouseEnter={clearSubmenuNow}
          onClick={() => {
            onClose();
            onOpenRename([activeSampleId]);
          }}
        />
      )}
      {targetIds.length === 1 && renameHistoryItems.length > 0 && (
        <div
          onClick={(e) => openSubmenu("renameHistory", e.currentTarget)}
          onMouseEnter={(e) => openSubmenu("renameHistory", e.currentTarget)}
          onMouseLeave={scheduleSubClose}
        >
          <SubmenuTriggerItem
            isOpen={subAnchor?.kind === "renameHistory"}
            onOpen={() => {}}
            icon={<History className="w-3.5 h-3.5 text-accent-fg" />}
            label="Rename History"
            rightSlot={
              <span className="font-mono text-[9.5px] text-fg-3">
                {renameHistoryItems.length}
              </span>
            }
          />
        </div>
      )}
      <MenuItem
        tone="accent"
        compactHeight
        icon={<Trash2 className="w-3.5 h-3.5 text-accent-fg" />}
        label="Move to Trash"
        rightSlot={<span className="font-mono text-[9.5px] text-fg-3">Del</span>}
        onMouseEnter={clearSubmenuNow}
        onClick={() => {
          onClose();
          void onMoveToTrash(targetIds);
        }}
      />
    </>
  );
};
