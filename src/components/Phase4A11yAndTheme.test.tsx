// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCENT_COLORS } from "../constants/palettes";
import {
  computeAccentOnColor,
  hexToRgbTriplet,
  normalizeAccentForTheme,
  srgbRelativeLuminance,
  wcagContrastRatio,
} from "../constants/themePalettes";
import { applyThemeAndAccentToDom } from "../store/themeDom";
import { useSampleStore } from "../store/useSampleStore";
import type { ThemeMode } from "../types";
import { InlineConfirmRowBar } from "./common/InlineConfirmDeleteButton";
import { SavedLayerContextMenu } from "./layers/SavedLayerContextMenu";
import { MiniDockContextMenu } from "./mini-dock/MiniDockContextMenu";
import { EmptyTrashConfirmModal } from "./modals/EmptyTrashConfirmModal";
import { BatchRenameModal } from "./modals/BatchRenameModal";
import { QuickCreatePopover } from "./QuickCreatePopover";
import { useActiveDrawerFilterCount } from "./sample-table/FilterDrawer";
import { SessionBinGeneralControls } from "./sample-table/SessionBinGeneralControls";
import { SliceContextMenu } from "./sample-table/SliceContextMenu";
import { SidebarFolderContextMenu } from "./sidebar/SidebarFolderContextMenu";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn().mockResolvedValue(undefined),
}));

function FilterCountProbe() {
  const count = useActiveDrawerFilterCount();
  return <span data-testid="drawer-filter-count">{count}</span>;
}

describe("Phase 4: WCAG 2.1 AA contrast, dialog a11y, and UI consistency", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    useSampleStore.setState({
      favoriteOnly: false,
      recentOnly: false,
      binFilterActive: false,
      slicesFilterActive: false,
      layersFilterActive: false,
      duplicatesFilterActive: false,
      trashFilterActive: false,
      typeFilter: "all",
      srFilter: null,
      selectedGenre: null,
      selectedTagIds: [],
      excludedTagIds: [],
      searchQuery: "",
      batchRenameSampleIds: null,
      batchRenameSliceIds: null,
      batchRenameLayerIds: null,
      layerHistory: [],
    });
  });

  it("achieves WCAG 2.1 AA (>= 4.5:1) for computeAccentOnColor across every accent preset and theme mode", () => {
    const modes: ThemeMode[] = ["dark", "light", "contrast"];
    for (const mode of modes) {
      for (const preset of ACCENT_COLORS) {
        const effective = normalizeAccentForTheme(preset.hex, mode);
        const [ar, ag, ab] = hexToRgbTriplet(effective);
        const accentLum = srgbRelativeLuminance(ar, ag, ab);
        const onHex = computeAccentOnColor(mode, preset.hex);
        const [or, og, ob] = hexToRgbTriplet(onHex);
        const onLum = srgbRelativeLuminance(or, og, ob);
        const ratio = wcagContrastRatio(accentLum, onLum);
        expect(
          ratio,
          `${preset.name} (${effective}) on ${mode} with ${onHex}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("guarantees --accent-fg-rgb meets WCAG 2.1 AA (>= 4.5:1) across dark, light, and contrast surfaces", () => {
    const surfaceLumByMode: Record<ThemeMode, number> = {
      dark: srgbRelativeLuminance(24, 24, 28), // #18181C
      light: srgbRelativeLuminance(234, 236, 239), // #EAECEF
      contrast: srgbRelativeLuminance(5, 5, 5), // #050505
    };

    for (const mode of ["dark", "light", "contrast"] as ThemeMode[]) {
      for (const preset of ACCENT_COLORS) {
        applyThemeAndAccentToDom(mode, preset.hex);
        const raw = document.documentElement.style
          .getPropertyValue("--accent-fg-rgb")
          .trim();
        const [r, g, b] = raw.split(/\s+/).map(Number);
        const ratio = wcagContrastRatio(
          srgbRelativeLuminance(r, g, b),
          surfaceLumByMode[mode]
        );
        expect(
          ratio,
          `${preset.name} --accent-fg-rgb (${raw}) on ${mode}`
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("renders EmptyTrashConfirmModal as alertdialog and focuses Cancel instead of destructive Empty", () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <EmptyTrashConfirmModal
        isOpen={true}
        trashedCount={4}
        trashedTotalBytes={2048}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    const alertDialog = screen.getByRole("alertdialog", {
      name: "Empty Recycle Bin",
    });
    expect(alertDialog).toBeTruthy();
    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancelBtn);
  });

  it("renders BatchRenameModal with layer-specific header and DAW relink warning in layer mode", () => {
    useSampleStore.setState({
      batchRenameLayerIds: [42],
      layerHistory: [
        {
          id: 42,
          layer_name: "Impact_Boom.wav",
          layer_path: "F:\\Audify\\user\\layers\\Impact_Boom.wav",
          duration_ms: 1800,
          lane_count: 2,
          clip_count: 2,
          sample_rate: 48000,
          channels: 2,
          bit_depth: 24,
          recipe_json: "{}",
          peaks_json: "[]",
          is_favorite: false,
          created_at: "2026-11-27T00:00:00Z",
          updated_at: "2026-11-27T00:00:00Z",
          file_exists: true,
        },
      ],
    });
    render(<BatchRenameModal />);
    expect(screen.getByText("RENAME LAYER")).toBeTruthy();
    expect(
      screen.getByText(/DAW timeline clips referencing the old name may need relinking/i)
    ).toBeTruthy();
  });

  it("counts layersFilterActive in useActiveDrawerFilterCount", () => {
    render(<FilterCountProbe />);
    expect(screen.getByTestId("drawer-filter-count").textContent).toBe("0");
    act(() => {
      useSampleStore.setState({ layersFilterActive: true });
    });
    expect(screen.getByTestId("drawer-filter-count").textContent).toBe("1");
  });

  it("uses dynamic Save submit label on QuickCreatePopover when title starts with Save", () => {
    render(
      <QuickCreatePopover
        title="Save Slice"
        defaultValue="kick_01"
        onCreated={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Save Slice" }));
    expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  });

  it("guarantees white danger button text and WCAG 2.1 AA contrast for danger tokens across dark, light, and contrast themes", () => {
    const surfaceByMode: Record<ThemeMode, [number, number, number]> = {
      dark: [20, 20, 23], // #141417 surface-1
      light: [234, 236, 239], // #EAECEF surface-1
      contrast: [5, 5, 5], // #050505 surface-1
    };

    for (const mode of ["dark", "light", "contrast"] as ThemeMode[]) {
      applyThemeAndAccentToDom(mode, "#3B82F6");

      const dangerBg = document.documentElement.style
        .getPropertyValue("--danger-rgb")
        .trim()
        .split(/\s+/)
        .map(Number);
      const dangerFg = document.documentElement.style
        .getPropertyValue("--danger-fg-rgb")
        .trim()
        .split(/\s+/)
        .map(Number);
      const dangerOn = document.documentElement.style
        .getPropertyValue("--c-danger-on")
        .trim();

      expect(dangerBg, `${mode} --danger-rgb`).toHaveLength(3);
      expect(dangerFg, `${mode} --danger-fg-rgb`).toHaveLength(3);
      expect(dangerOn.toUpperCase(), `${mode} --c-danger-on`).toBe("#FFFFFF");

      const [onR, onG, onB] = hexToRgbTriplet(dangerOn);
      const buttonContrast = wcagContrastRatio(
        srgbRelativeLuminance(dangerBg[0], dangerBg[1], dangerBg[2]),
        srgbRelativeLuminance(onR, onG, onB)
      );
      expect(
        buttonContrast,
        `${mode} solid danger button contrast`
      ).toBeGreaterThanOrEqual(4.5);

      const [sr, sg, sb] = surfaceByMode[mode];
      const fgContrast = wcagContrastRatio(
        srgbRelativeLuminance(dangerFg[0], dangerFg[1], dangerFg[2]),
        srgbRelativeLuminance(sr, sg, sb)
      );
      expect(
        fgContrast,
        `${mode} danger-fg text on surface-1 contrast`
      ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("renders all SidebarFolderContextMenu icons and items with active theme accent tokens", () => {
    render(
      <SidebarFolderContextMenu
        menu={{
          x: 40,
          y: 40,
          title: "Ambient",
          explorerTargets: [{ label: "Show in Explorer", path: "F:\\sounds\\Ambient" }],
          primaryCopyPath: "F:\\sounds\\Ambient",
          onSyncFolder: vi.fn(),
          onCreateSubfolder: vi.fn(),
          onImportAudioFiles: vi.fn(),
          onRenameSubfolder: vi.fn(),
          onTrashSubfolder: vi.fn(),
          onOpenSettings: vi.fn(),
          settingsLabel: "Manage Library in Settings",
        }}
        onClose={vi.fn()}
        onShowInFolder={vi.fn()}
        onCopyPath={vi.fn()}
      />
    );

    const header = screen.getByText("Ambient");
    expect(header.className).toContain("text-accent-fg");

    const items = screen.getAllByRole("menuitem");
    expect(items).toHaveLength(8);
    for (const item of items) {
      expect(item.className).toContain("hover:bg-accent-soft");
      expect(item.className).not.toContain("text-fg-2");
      const iconSvg = item.querySelector("svg");
      expect(iconSvg).toBeTruthy();
      expect(iconSvg?.getAttribute("class")).toContain("text-accent-fg");
      expect(iconSvg?.getAttribute("class")).not.toContain("text-fg-2");
    }
  });

  it("renders InlineConfirmRowBar with high-contrast prompt text, danger-fg icon, and solid danger confirm button", () => {
    render(
      <InlineConfirmRowBar
        prompt='Remove "sounds" from database?'
        confirmLabel="Remove"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    const promptText = screen.getByText('Remove "sounds" from database?');
    const promptWrapper = promptText.parentElement;
    expect(promptWrapper?.className).toContain("text-fg");
    expect(promptWrapper?.className).not.toContain("text-danger");
    expect(promptWrapper?.querySelector("svg")?.getAttribute("class")).toContain(
      "text-danger-fg"
    );

    const removeBtn = screen.getByRole("button", { name: "Remove" });
    expect(removeBtn.className).toContain("bg-danger");
    expect(removeBtn.className).toContain("text-danger-on");
  });

  it("aligns MiniDockContextMenu (Option 1A) order/labels/header with SampleContextMenu and exposes Copy Folder Path across item menus", () => {
    const sample = {
      id: 11,
      library_id: 1,
      file_path: "F:/Audio/Minecraft/death.wav",
      file_name: "death.wav",
      folder_path: "F:/Audio/Minecraft",
      extension: "wav",
      duration_ms: 900,
      sample_rate: 48000,
      channels: 2,
      bit_depth: 24,
      file_size: 4096,
      is_favorite: false,
      is_loop: false,
      genre: "",
      artist: "",
      album: "",
      year: "",
      peaks_json: "[]",
      created_at: "2026-12-01",
      tags: [],
    };
    const copyFolderSpy = vi.fn().mockResolvedValue(undefined);
    useSampleStore.setState({
      samples: [sample],
      selectedSampleIds: [sample.id],
      enableLicensesSystem: true,
      collections: [
        {
          id: 1,
          name: "Favorites Pack",
          color: "#3B82F6",
          icon: "folder",
          parent_id: null,
          created_at: "",
          sample_count: 1,
        },
      ],
      tags: [{ id: 1, name: "Hit", color: "#3B82F6", sample_count: 1 }],
      genres: [{ id: 1, name: "SFX", color: "#3B82F6", sample_count: 1 }],
      copySampleFolderPaths: copyFolderSpy,
    });

    const { unmount } = render(
      <MiniDockContextMenu
        menu={{ sample, x: 24, y: 24 }}
        onClose={vi.fn()}
      />
    );

    // Header matches SampleContextMenu accent mono filename header
    expect(screen.getByText("death.wav").className).toContain("text-accent-fg");

    // Option 1A unified order & labels
    const labels = screen
      .getAllByRole("menuitem")
      .map((el) => el.textContent ?? "");
    const expectedOrder = [
      "Add to Bin",
      "Layers",
      "Copy Credits",
      "Add to Collection",
      "Assign Tag",
      "Assign Genre",
      "Add to Favorites",
      "Copy File Path",
      "Copy Folder Path",
      "Show in Explorer",
      "Find Similar Sounds",
    ];
    let prevIdx = -1;
    for (const label of expectedOrder) {
      const foundIdx = labels.findIndex((txt) => txt.includes(label));
      expect(foundIdx, `Missing "${label}" in MiniDockContextMenu`).toBeGreaterThan(prevIdx);
      prevIdx = foundIdx;
    }

    fireEvent.click(screen.getByRole("menuitem", { name: /Copy Folder Path/i }));
    expect(copyFolderSpy).toHaveBeenCalledWith([sample]);
    unmount();

    // SliceContextMenu & SavedLayerContextMenu both include Copy Folder Path
    const sliceEntry = {
      id: 7,
      slice_name: "hit_slice.wav",
      slice_path: "F:/Audify/user/slices/hit_slice.wav",
      source_sample_id: 11,
      source_file_name: "death.wav",
      source_file_path: "F:/Audio/Minecraft/death.wav",
      start_sec: 0,
      end_sec: 0.5,
      duration_ms: 500,
      sample_rate: 48000,
      channels: 2,
      bit_depth: 24,
      pitch_semitones: 0,
      micro_fade: true,
      peaks_json: "[]",
      is_favorite: false,
      created_at: "2026-12-01",
      file_exists: true,
    };
    const sliceRender = render(
      <SliceContextMenu
        contextMenu={{ x: 20, y: 20, entry: sliceEntry, targetIds: [7] }}
        setContextMenu={vi.fn()}
        sliceByIdMap={new Map([[7, sliceEntry]])}
      />
    );
    expect(
      screen.getByRole("menuitem", { name: /Copy Folder Path/i })
    ).toBeTruthy();
    sliceRender.unmount();

    const layerEntry = {
      id: 9,
      layer_name: "Impact_Boom.wav",
      layer_path: "F:/Audify/user/layers/Impact_Boom.wav",
      duration_ms: 1200,
      lane_count: 2,
      clip_count: 2,
      sample_rate: 48000,
      channels: 2,
      bit_depth: 24,
      recipe_json: "{}",
      peaks_json: "[]",
      is_favorite: false,
      created_at: "2026-12-01",
      updated_at: "2026-12-01",
      file_exists: true,
    };
    render(
      <SavedLayerContextMenu
        menu={{ entry: layerEntry, x: 20, y: 20 }}
        mode="saved"
        allEntries={[layerEntry]}
        selectedLayerIds={[9]}
        selectedSet={new Set([9])}
        onClose={vi.fn()}
        onPreviewLayer={vi.fn()}
        onEditInLayers={vi.fn()}
        onToggleFavorite={vi.fn()}
        onToggleFavoritesBatch={vi.fn()}
        onOpenRenameModal={vi.fn()}
        onRevealInExplorer={vi.fn()}
        onTrashLayers={vi.fn()}
        onRestoreLayers={vi.fn()}
        onEmptyLayers={vi.fn()}
      />
    );
    expect(
      screen.getByRole("menuitem", { name: /Copy Folder Path/i })
    ).toBeTruthy();
  });

  it("pins SessionBinGeneralControls status to bottom-right, arms Clear Bin in a single flat button, and supports Undo toast restore", () => {
    const samples = [
      {
        id: 1,
        library_id: 1,
        file_path: "F:/Audio/a.wav",
        file_name: "a.wav",
        folder_path: "F:/Audio",
        extension: "wav",
        duration_ms: 400,
        sample_rate: 48000,
        channels: 2,
        bit_depth: 24,
        file_size: 2048,
        is_favorite: false,
        is_loop: false,
        genre: "",
        artist: "",
        album: "",
        year: "",
        peaks_json: "[]",
        created_at: "2026-12-01",
        tags: [],
      },
      {
        id: 2,
        library_id: 1,
        file_path: "F:/Audio/b.wav",
        file_name: "b.wav",
        folder_path: "F:/Audio",
        extension: "wav",
        duration_ms: 400,
        sample_rate: 48000,
        channels: 2,
        bit_depth: 24,
        file_size: 2048,
        is_favorite: false,
        is_loop: false,
        genre: "",
        artist: "",
        album: "",
        year: "",
        peaks_json: "[]",
        created_at: "2026-12-01",
        tags: [],
      },
    ];
    const origClearBin = useSampleStore.getState().clearBin;
    const clearBinSpy = vi.fn();
    vi.useFakeTimers();
    try {
      useSampleStore.setState({
        allProfileSamples: samples,
        rawSamples: samples,
        binSampleIds: [1, 2],
        binFilterActive: true,
        selectedSampleIds: [],
        clearBin: clearBinSpy,
      });

      const { container } = render(<SessionBinGeneralControls />);
      const root = container.firstElementChild as HTMLElement;
      expect(root.className).toContain("flex-1");
      expect(root.className).toContain("items-start");
      expect(root.className).toContain("justify-between");

      const statusText = screen.getByText(/2 tracks in Session Bin/i);
      expect(statusText.parentElement?.className).toContain("self-end");

      // 1st click arms the same single flat button (zero modal popup, zero nested box)
      fireEvent.click(screen.getByRole("button", { name: "Clear Bin" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      const armedBtn = screen.getByRole("button", { name: "Clear 2 tracks?" });
      expect(armedBtn.className).toContain("bg-accent-soft");
      expect(armedBtn.className).toContain("border-accent");
      expect(clearBinSpy).not.toHaveBeenCalled();

      // Immediate double-click within guard window is safely ignored
      fireEvent.click(armedBtn);
      expect(clearBinSpy).not.toHaveBeenCalled();

      // Escape disarms cleanly
      fireEvent.keyDown(window, { key: "Escape" });
      expect(screen.queryByRole("button", { name: "Clear 2 tracks?" })).toBeNull();
      expect(screen.getByRole("button", { name: "Clear Bin" })).toBeTruthy();

      // Re-arm, wait past guard window, click again to confirm
      fireEvent.click(screen.getByRole("button", { name: "Clear Bin" }));
      act(() => {
        vi.advanceTimersByTime(350);
      });
      fireEvent.click(screen.getByRole("button", { name: "Clear 2 tracks?" }));
      expect(clearBinSpy).toHaveBeenCalledTimes(1);

      // Verify real store clearBin emits an Undo toast action that restores Session Bin
      useSampleStore.setState({
        clearBin: origClearBin,
        binSampleIds: [1, 2],
        binFilterActive: true,
      });
      act(() => {
        useSampleStore.getState().clearBin();
      });
      expect(useSampleStore.getState().binSampleIds).toEqual([]);
      expect(useSampleStore.getState().binFilterActive).toBe(false);
      const notice = useSampleStore.getState().statusNotice;
      expect(notice?.message).toMatch(/Cleared 2 tracks from Session Bin/i);
      expect(notice?.actionLabel).toBe("Undo");
      expect(typeof notice?.onAction).toBe("function");

      act(() => {
        notice?.onAction?.();
      });
      expect(useSampleStore.getState().binSampleIds).toEqual([1, 2]);
      expect(useSampleStore.getState().binFilterActive).toBe(true);
    } finally {
      useSampleStore.setState({
        clearBin: origClearBin,
        statusNotice: null,
        binSampleIds: [],
        binFilterActive: false,
      });
      vi.useRealTimers();
    }
  });
});
