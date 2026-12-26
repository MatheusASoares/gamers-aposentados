"use client";

import { useRef, useState, useTransition, type KeyboardEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Shield,
  Scroll,
  Image as ImageIcon,
  Check,
  Lock,
  Swords,
  Crown,
  Gamepad2,
  ShieldCheck,
  Flame,
  Skull,
  Loader2,
  Maximize2,
  X,
  Trophy,
  Cat,
  Radio,
  Moon,
  Hourglass,
  Compass,
  Atom,
  Sun,
} from "lucide-react";
import {
  GUILD_REWARDS_CATALOG,
  GuildRewardItem,
  GuildRewardType,
  isGuildRewardUnlocked,
  resolveGuildCosmetic,
} from "@/lib/constants/guild-rewards";
import { equipGuildCosmeticsAction } from "@/app/lib/guild-gamification-actions";
import { BannerFxOverlay } from "@/components/profile/banner-fx-overlay";
import { GuildMascotCompanion } from "./GuildMascotCompanion";
import { GuildStatusBanner } from "./GuildStatusBanner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface GuildRewardsCustomizationModuleProps {
  guildId: string;
  guildLevel: number;
  isLeader: boolean;
  equippedBanner: string | null;
  equippedEmblem: string | null;
  equippedTitle: string | null;
  equippedMascot?: string | null;
}

type OptimisticCosmeticSlot = {
  guildId: string;
  baseValue: string | null;
  equippedValue: string;
};

const RARITY_LABELS_PT: Record<GuildRewardItem["rarity"], string> = {
  COMMON: "Comum",
  UNCOMMON: "Incomum",
  RARE: "Raro",
  EPIC: "Épico",
  LEGENDARY: "Lendário",
  MYTHIC: "Mítico",
};

export function GuildRewardsCustomizationModule({
  guildId,
  guildLevel,
  isLeader,
  equippedBanner,
  equippedEmblem,
  equippedTitle,
  equippedMascot,
}: GuildRewardsCustomizationModuleProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<GuildRewardType>("MASCOT");
  const tabRefs = useRef<Partial<Record<GuildRewardType, HTMLButtonElement | null>>>({});

  // Optimistic equipped overlay scoped to guildId + server base value
  const [optimisticEquipped, setOptimisticEquipped] = useState<
    Partial<Record<GuildRewardType, OptimisticCosmeticSlot>>
  >({});

  // Inline error feedback scoped to guildId
  const [actionErrorState, setActionErrorState] = useState<{
    guildId: string;
    message: string;
  } | null>(null);

  // Fullscreen inspect modal for banners
  const [inspectBanner, setInspectBanner] = useState<GuildRewardItem | null>(null);

  // Polite status message scoped to guildId (timer cleared on next equip)
  const [statusMessageState, setStatusMessageState] = useState<{
    guildId: string;
    message: string;
  } | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [loadingName, setLoadingName] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const resolveEquipped = (
    type: GuildRewardType,
    serverValue: string | null
  ): string | null => {
    const slot = optimisticEquipped[type];
    if (slot && slot.guildId === guildId && slot.baseValue === serverValue) {
      return slot.equippedValue;
    }
    return serverValue;
  };

  const currentEmblem = resolveEquipped("EMBLEM", equippedEmblem);
  const currentBanner = resolveEquipped("BANNER", equippedBanner);
  const currentTitle = resolveEquipped("TITLE", equippedTitle);
  const currentMascot = resolveEquipped("MASCOT", equippedMascot ?? null);
  const equippedMascotItem = resolveGuildCosmetic("MASCOT", currentMascot);
  const equippedBannerItem = resolveGuildCosmetic("BANNER", currentBanner);
  const equippedEmblemItem = resolveGuildCosmetic("EMBLEM", currentEmblem);
  const equippedTitleItem = resolveGuildCosmetic("TITLE", currentTitle);
  const actionError =
    actionErrorState?.guildId === guildId ? actionErrorState.message : null;
  const statusMessage =
    statusMessageState?.guildId === guildId ? statusMessageState.message : null;

  const emblemsList = GUILD_REWARDS_CATALOG.filter((i) => i.type === "EMBLEM");
  const bannersList = GUILD_REWARDS_CATALOG.filter((i) => i.type === "BANNER");
  const titlesList = GUILD_REWARDS_CATALOG.filter((i) => i.type === "TITLE");
  const mascotsList = GUILD_REWARDS_CATALOG.filter((i) => i.type === "MASCOT");

  const WARDROBE_TABS: Array<{
    type: GuildRewardType;
    label: string;
    count: number;
    icon: typeof Cat;
  }> = [
    { type: "MASCOT", label: "Mascotes", count: mascotsList.length, icon: Cat },
    { type: "BANNER", label: "Banners", count: bannersList.length, icon: ImageIcon },
    { type: "EMBLEM", label: "Brasões", count: emblemsList.length, icon: Shield },
    { type: "TITLE", label: "Títulos", count: titlesList.length, icon: Scroll },
  ];

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    const total = WARDROBE_TABS.length;
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % total;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + total) % total;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = total - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = WARDROBE_TABS[nextIndex].type;
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const getRarityStyle = (rarity: GuildRewardItem["rarity"]) => {
    switch (rarity) {
      case "COMMON":
        return "border-zinc-700 bg-zinc-800/80 text-zinc-300";
      case "UNCOMMON":
        return "border-emerald-500/40 bg-emerald-950/40 text-emerald-300";
      case "RARE":
        return "border-sky-500/40 bg-sky-950/40 text-sky-300";
      case "EPIC":
        return "border-violet-500/50 bg-violet-950/40 text-violet-300";
      case "LEGENDARY":
        return "border-amber-400/60 bg-amber-950/40 text-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.3)]";
      case "MYTHIC":
        return "border-rose-400/80 bg-gradient-to-r from-rose-950/70 to-rose-900/50 text-rose-200 shadow-[0_0_20px_rgba(244,63,94,0.35)] animate-pulse motion-reduce:animate-none";
    }
  };

  const renderEmblemIcon = (iconName?: string, className = "h-8 w-8") => {
    switch (iconName) {
      case "Shield":
        return <Shield className={className} />;
      case "Swords":
        return <Swords className={className} />;
      case "Gamepad2":
        return <Gamepad2 className={className} />;
      case "ShieldCheck":
        return <ShieldCheck className={className} />;
      case "Flame":
        return <Flame className={className} />;
      case "Crown":
        return <Crown className={className} />;
      case "Skull":
        return <Skull className={className} />;
      default:
        return <Shield className={className} />;
    }
  };

  const renderTitleIcon = (iconName?: string, className = "h-5 w-5") => {
    switch (iconName) {
      case "Radio":
        return <Radio className={cn(className, "text-emerald-400 shrink-0")} />;
      case "Moon":
        return <Moon className={cn(className, "text-rose-400 shrink-0")} />;
      case "Hourglass":
        return <Hourglass className={cn(className, "text-cyan-400 shrink-0")} />;
      case "Flame":
        return <Flame className={cn(className, "text-orange-400 shrink-0")} />;
      case "Compass":
        return <Compass className={cn(className, "text-amber-400 shrink-0")} />;
      case "Atom":
        return <Atom className={cn(className, "text-cyan-400 shrink-0")} />;
      case "Sun":
        return <Sun className={cn(className, "text-amber-400 shrink-0")} />;
      default:
        return <Scroll className={cn(className, "text-amber-400 shrink-0")} />;
    }
  };

  const handleDirectEquip = (item: GuildRewardItem) => {
    if (!isLeader) return;
    setActionErrorState(null);
    setLoadingName(item.name);
    startTransition(async () => {
      const payload: {
        guildId: string;
        banner?: string | null;
        emblem?: string | null;
        title?: string | null;
        mascot?: string | null;
      } = { guildId };
      let serverBaseValue: string | null = null;
      if (item.type === "BANNER") {
        payload.banner = item.name;
        serverBaseValue = equippedBanner;
      } else if (item.type === "EMBLEM") {
        payload.emblem = item.name;
        serverBaseValue = equippedEmblem;
      } else if (item.type === "TITLE") {
        payload.title = item.name;
        serverBaseValue = equippedTitle;
      } else if (item.type === "MASCOT") {
        payload.mascot = item.name;
        serverBaseValue = equippedMascot ?? null;
      }

      try {
        const res = await equipGuildCosmeticsAction(payload);
        if (res.success) {
          setOptimisticEquipped((prev) => ({
            ...prev,
            [item.type]: {
              guildId,
              baseValue: serverBaseValue,
              equippedValue: item.name,
            },
          }));
          if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
          setStatusMessageState({
            guildId,
            message: `${item.name} equipado na sede.`,
          });
          statusTimerRef.current = setTimeout(() => {
            setStatusMessageState(null);
            statusTimerRef.current = null;
          }, 3500);
          router.refresh();
        } else {
          setActionErrorState({
            guildId,
            message: res.error || "Erro ao equipar recompensa.",
          });
        }
      } catch {
        setActionErrorState({
          guildId,
          message: "Falha na comunicação com o servidor ao equipar recompensa.",
        });
      } finally {
        setLoadingName(null);
      }
    });
  };

  return (
    <div
      className="glass-card animate-fade-in-up relative flex flex-col overflow-hidden rounded-[1.5rem] border border-white/10 bg-zinc-950/90 shadow-2xl p-5 sm:p-7 md:p-8"
      data-testid="guild-rewards-wardrobe"
    >
      {/* Ambient background glows */}
      <div className="pointer-events-none absolute -top-32 -left-32 h-96 w-96 rounded-full bg-primary/20 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-secondary/15 blur-[100px]" />

      {/* Header Info com Pill Tabs (4 Categorias) */}
      <div className="relative z-10 flex flex-col gap-5 border-b border-white/10 pb-6 mb-7 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-400/10 text-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.25)]">
            <Trophy aria-hidden="true" className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-wider text-white flex items-center gap-2">
              Armário de Recompensas
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300 font-medium">
              Mascotes vivos, banners cinematográficos, brasões e títulos da guilda.
            </p>
          </div>
        </div>

        {/* Responsive Dual-Paradigm Tabs Navigation (Symmetrical 2x2 on Mobile, Sleek 4x1 on Desktop) */}
        <div
          role="tablist"
          aria-label="Categorias do Armário de Recompensas"
          className="grid grid-cols-2 gap-1.5 w-full rounded-2xl border border-white/10 bg-zinc-900/90 p-1.5 backdrop-blur-md md:flex md:w-auto md:items-center md:rounded-full shrink-0"
        >
          {WARDROBE_TABS.map((tab, index) => {
            const TabIcon = tab.icon;
            const isSelected = activeTab === tab.type;
            const tabKey = tab.type.toLowerCase();

            return (
              <button
                key={tab.type}
                ref={(el) => {
                  tabRefs.current[tab.type] = el;
                }}
                type="button"
                id={`wardrobe-tab-${tabKey}`}
                role="tab"
                aria-selected={isSelected}
                aria-controls={`wardrobe-panel-${tabKey}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.type)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={cn(
                  "no-theme flex min-h-11 md:min-h-9 items-center justify-center gap-2 rounded-xl md:rounded-full px-3 sm:px-4 md:px-5 py-2.5 md:py-2 text-xs font-black uppercase tracking-wider whitespace-nowrap shrink-0 transition-colors duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900",
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-[0_0_15px_var(--theme-glow)]"
                    : "text-zinc-400 hover:text-white hover:bg-white/5"
                )}
              >
                <TabIcon aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="tabular-nums">{tab.label} ({tab.count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <GuildStatusBanner
          message={statusMessage}
          onDismiss={() => setStatusMessageState(null)}
          dismissLabel="Fechar aviso de status"
          className="relative z-10 mb-6"
        />
      )}

      {actionError && (
        <div
          role="alert"
          className="relative z-10 mb-6 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-bold text-rose-300"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionErrorState(null)}
            aria-label="Fechar aviso de erro"
            className="flex h-11 w-11 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/20 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: MASCOTES DA GUILDA (PREVIEW ESTÁTICO NO ARMÁRIO; ANIMADO QUANDO EQUIPADO) */}
      {activeTab === "MASCOT" && (
        <div
          id="wardrobe-panel-mascot"
          role="tabpanel"
          aria-labelledby="wardrobe-tab-mascot"
          className="relative z-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {mascotsList.map((item) => {
            const isUnlocked = isGuildRewardUnlocked(item.level, guildLevel);
            const isEquipped = equippedMascotItem?.id === item.id;
            const isLoading = loadingName === item.name && isPending;

            return (
              <div
                key={item.id}
                className={cn(
                  "relative flex flex-col justify-between overflow-hidden rounded-2xl border p-5 transition-[border-color,background-color] duration-300",
                  !isUnlocked
                    ? "border-zinc-800/40 bg-zinc-900/20 opacity-60"
                    : isEquipped
                    ? "border-primary bg-primary/15 shadow-[0_0_30px_var(--theme-glow)] ring-1 ring-primary/60"
                    : "border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-900/80"
                )}
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded-md border px-2.5 py-0.5 text-xs font-black uppercase tracking-wider", getRarityStyle(item.rarity))}>
                        {RARITY_LABELS_PT[item.rarity]}
                      </span>
                      {item.gameTag && (
                        <span className="rounded-md border border-primary/40 bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">
                          <span aria-hidden="true">🎮 </span>
                          {item.gameTag}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono font-bold text-zinc-300 tabular-nums">
                      Nv. {item.level}
                    </span>
                  </div>

                  {/* Clean Mascot Preview Stage */}
                  <div className="my-4 flex flex-col items-center justify-center rounded-xl border border-white/5 bg-zinc-950/70 py-6 px-4 shadow-inner relative">
                    <div className="pointer-events-none absolute inset-0 rounded-xl bg-gradient-to-b from-transparent via-primary/5 to-transparent" />
                    <GuildMascotCompanion
                      key={`wardrobe-mascot-${item.id}`}
                      mascot={item}
                      size="md"
                      interactive={false}
                      animated={false}
                    />
                  </div>

                  <h3 className="text-sm sm:text-base font-black text-white text-center mt-2 truncate">
                    {item.name}
                  </h3>
                </div>

                {/* Actions */}
                <div className="mt-5 pt-3 border-t border-white/5 flex items-center gap-2">
                  {!isUnlocked ? (
                    <div className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-zinc-500 w-full">
                      <Lock aria-hidden="true" className="h-4 w-4" />
                      Bloqueado (Requer Nível {item.level})
                    </div>
                  ) : isEquipped ? (
                    <div className="flex min-h-11 sm:min-h-10 items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/20 py-2.5 text-xs font-black uppercase tracking-wider text-primary shadow-[0_0_15px_var(--theme-glow)] w-full">
                      <Check aria-hidden="true" className="h-4 w-4" />
                      Equipado na Sede
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!isLeader || isLoading}
                      onClick={() => handleDirectEquip(item)}
                      className="no-theme flex-1 flex min-h-11 sm:min-h-10 items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 px-4 text-xs font-black uppercase tracking-wider text-primary-foreground hover:brightness-110 transition-colors shadow-[0_0_15px_var(--theme-glow)] disabled:opacity-50 w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                    >
                      {isLoading ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : isLeader ? "Equipar Mascote" : "Apenas Líder"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: BANNERS PANORÂMICOS (4:1 Aspect Ratio) */}
      {activeTab === "BANNER" && (
        <div
          id="wardrobe-panel-banner"
          role="tabpanel"
          aria-labelledby="wardrobe-tab-banner"
          className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-6"
        >
          {bannersList.map((item) => {
            const isUnlocked = isGuildRewardUnlocked(item.level, guildLevel);
            const isEquipped = equippedBannerItem?.id === item.id;
            const isLoading = loadingName === item.name && isPending;

            return (
              <div
                key={item.id}
                className={cn(
                  "relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 sm:p-5 transition-[border-color,background-color] duration-300",
                  !isUnlocked
                    ? "border-zinc-800/40 bg-zinc-900/20 opacity-60"
                    : isEquipped
                    ? "border-primary bg-primary/15 shadow-[0_0_25px_var(--theme-glow)] ring-1 ring-primary/50"
                    : "border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-900/80"
                )}
              >
                <div>
                  {/* Top Badges */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded-md border px-2.5 py-0.5 text-xs font-black uppercase tracking-wider", getRarityStyle(item.rarity))}>
                        {RARITY_LABELS_PT[item.rarity]}
                      </span>
                      {item.gameTag && (
                        <span className="rounded-md border border-secondary/40 bg-secondary/15 px-2 py-0.5 text-xs font-bold text-secondary">
                          🎮 {item.gameTag}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono font-bold text-zinc-300 tabular-nums">
                      Nv. {item.level}
                    </span>
                  </div>

                  {/* Panoramic 4:1 Banner Card */}
                  <div className="group relative aspect-[4/1] w-full overflow-hidden rounded-xl border border-zinc-700 bg-zinc-950 my-2 shadow-inner">
                    {item.assetUrl ? (
                      <>
                        <Image
                          src={item.assetUrl}
                          alt={item.name}
                          fill
                          unoptimized
                          sizes="(max-width: 1024px) 100vw, 50vw"
                          className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        <BannerFxOverlay effectType={item.effectType} bannerId={item.id} />
                      </>
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-zinc-500">
                        <ImageIcon className="h-8 w-8 opacity-40" />
                      </div>
                    )}

                    {/* Zoom / Fullscreen HD Inspector Button */}
                    <button
                      type="button"
                      onClick={() => setInspectBanner(item)}
                      aria-label={`Visualizar banner ${item.name} em tela cheia (HD)`}
                      className="no-theme absolute top-2 right-2 flex min-h-11 min-w-11 md:min-h-8 md:min-w-0 items-center justify-center gap-1 rounded-lg border border-white/20 bg-black/70 px-3 py-1.5 text-xs font-bold text-white opacity-100 md:opacity-80 md:group-hover:opacity-100 md:group-focus-within:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 transition-colors backdrop-blur-md hover:bg-black/90"
                      title="Visualizar em Tela Cheia"
                    >
                      <Maximize2 aria-hidden="true" className="h-3.5 w-3.5" />
                      <span>HD</span>
                    </button>

                    <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between">
                      <span className="text-sm font-black uppercase tracking-wider text-white drop-shadow-md">
                        {item.name}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 pt-3 border-t border-white/5 flex items-center gap-2">
                  {!isUnlocked ? (
                    <div className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-zinc-500 w-full">
                      <Lock className="h-4 w-4" />
                      Bloqueado (Requer Nível {item.level})
                    </div>
                  ) : isEquipped ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/20 py-2.5 text-xs font-black uppercase tracking-wider text-primary shadow-[0_0_15px_var(--theme-glow)] w-full">
                      <Check className="h-4 w-4" />
                      Equipado na Sede
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!isLeader || isLoading}
                      onClick={() => handleDirectEquip(item)}
                      className="no-theme flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 px-4 text-xs font-black uppercase tracking-wider text-primary-foreground hover:brightness-110 transition-colors shadow-[0_0_15px_var(--theme-glow)] disabled:opacity-50 w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                    >
                      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : isLeader ? "Equipar na Sede" : "Apenas Líder"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: BRASÕES DE HONRA (EMBLEMS) */}
      {activeTab === "EMBLEM" && (
        <div
          id="wardrobe-panel-emblem"
          role="tabpanel"
          aria-labelledby="wardrobe-tab-emblem"
          className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {emblemsList.map((item) => {
            const isUnlocked = isGuildRewardUnlocked(item.level, guildLevel);
            const isEquipped = equippedEmblemItem?.id === item.id;
            const isLoading = loadingName === item.name && isPending;

            return (
              <div
                key={item.id}
                className={cn(
                  "relative flex flex-col justify-between rounded-2xl border p-5 transition-[border-color,background-color] duration-300",
                  !isUnlocked
                    ? "border-zinc-800/40 bg-zinc-900/20 opacity-60"
                    : isEquipped
                    ? "border-primary bg-primary/15 shadow-[0_0_25px_var(--theme-glow)] ring-1 ring-primary/50"
                    : "border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-900/80"
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded-md border px-2.5 py-0.5 text-xs font-black uppercase tracking-wider", getRarityStyle(item.rarity))}>
                        {RARITY_LABELS_PT[item.rarity]}
                      </span>
                      {item.gameTag && (
                        <span className="rounded-md border border-primary/35 bg-primary/15 px-2 py-0.5 text-xs font-bold text-primary">
                          🎮 {item.gameTag}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono font-bold text-zinc-300 tabular-nums">
                      Nv. {item.level}
                    </span>
                  </div>

                  {/* Emblem Showcase Frame */}
                  <div className="my-4 flex items-center justify-center min-h-[140px]">
                    {item.assetUrl ? (
                      <div className="relative h-28 w-28 sm:h-32 sm:w-32 transition-transform duration-300 hover:scale-110">
                        <div className="pointer-events-none absolute inset-0 rounded-full bg-amber-500/25 blur-2xl animate-pulse motion-reduce:animate-none" />
                        <Image
                          src={item.assetUrl}
                          alt={item.name}
                          fill
                          unoptimized
                          sizes="140px"
                          className="object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.9)] drop-shadow-[0_0_18px_rgba(245,158,11,0.45)]"
                        />
                      </div>
                    ) : (
                      <div
                        className={cn(
                          "relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-2xl border-2 bg-zinc-950 shadow-xl transition-transform hover:scale-105 overflow-hidden",
                          item.cssClass || "border-zinc-700 text-zinc-300"
                        )}
                      >
                        {renderEmblemIcon(item.icon, "h-12 w-12 sm:h-14 sm:w-14")}
                      </div>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-white text-center mt-2 truncate">
                    {item.name}
                  </h3>
                </div>

                {/* Actions */}
                <div className="mt-4 pt-3 border-t border-white/5 flex items-center gap-2">
                  {!isUnlocked ? (
                    <div className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-zinc-500 w-full">
                      <Lock className="h-4 w-4" />
                      Bloqueado (Requer Nível {item.level})
                    </div>
                  ) : isEquipped ? (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-primary/50 bg-primary/20 py-2.5 text-xs font-black uppercase tracking-wider text-primary shadow-[0_0_15px_var(--theme-glow)] w-full">
                      <Check className="h-4 w-4" />
                      Equipado na Sede
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!isLeader || isLoading}
                      onClick={() => handleDirectEquip(item)}
                      className="no-theme flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 px-4 text-xs font-black uppercase tracking-wider text-primary-foreground hover:brightness-110 transition-colors shadow-[0_0_15px_var(--theme-glow)] disabled:opacity-50 w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                    >
                      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : isLeader ? "Equipar na Sede" : "Apenas Líder"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 4: TÍTULOS DE HONRA (TITLES) */}
      {activeTab === "TITLE" && (
        <div
          id="wardrobe-panel-title"
          role="tabpanel"
          aria-labelledby="wardrobe-tab-title"
          className="relative z-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {titlesList.map((item) => {
            const isUnlocked = isGuildRewardUnlocked(item.level, guildLevel);
            const isEquipped = equippedTitleItem?.id === item.id;
            const isLoading = loadingName === item.name && isPending;

            return (
              <div
                key={item.id}
                className={cn(
                  "relative flex flex-col justify-between rounded-2xl border p-5 transition-[border-color,background-color] duration-300",
                  !isUnlocked
                    ? "border-zinc-800/40 bg-zinc-900/20 opacity-60"
                    : isEquipped
                    ? "border-primary bg-primary/15 shadow-[0_0_25px_var(--theme-glow)] ring-1 ring-primary/50"
                    : "border-zinc-800/80 bg-zinc-900/50 hover:border-zinc-700 hover:bg-zinc-900/80"
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className={cn("rounded-md border px-2.5 py-0.5 text-xs font-black uppercase tracking-wider", getRarityStyle(item.rarity))}>
                        {RARITY_LABELS_PT[item.rarity]}
                      </span>
                      {item.gameTag && (
                        <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-bold text-zinc-300">
                          🎮 {item.gameTag}
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono font-bold text-zinc-300 tabular-nums">
                      Nv. {item.level}
                    </span>
                  </div>

                  {/* Title Custom Game-Authentic Showcase Badge */}
                  <div className="my-5 flex flex-col items-center justify-center min-h-[100px] rounded-2xl border border-white/5 bg-zinc-950/70 p-4 shadow-inner relative overflow-hidden">
                    <div className={cn(
                      "inline-flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs sm:text-sm font-black uppercase tracking-wider backdrop-blur-md transition-transform duration-300 hover:scale-105 text-center",
                      item.cssClass || "border-amber-400/40 bg-amber-400/10 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.2)]"
                    )}>
                      {renderTitleIcon(item.icon, "h-5 w-5")}
                      <span className="drop-shadow-md">{item.name}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-4 pt-3 border-t border-white/5 flex items-center gap-2">
                  {!isUnlocked ? (
                    <div className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-bold text-zinc-500 w-full">
                      <Lock className="h-4 w-4" />
                      Bloqueado (Requer Nível {item.level})
                    </div>
                  ) : isEquipped ? (
                    <div className={cn(
                      "flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-black uppercase tracking-wider shadow-lg w-full",
                      item.cssClass || "border-amber-400/50 bg-amber-950/40 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.3)]"
                    )}>
                      <Check className="h-4 w-4" />
                      Equipado na Sede
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!isLeader || isLoading}
                      onClick={() => handleDirectEquip(item)}
                      className="no-theme flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 px-4 text-xs font-black uppercase tracking-wider text-primary-foreground hover:brightness-110 transition-colors shadow-[0_0_15px_var(--theme-glow)] disabled:opacity-50 w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950"
                    >
                      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : isLeader ? "Equipar na Sede" : "Apenas Líder"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* FULLSCREEN HD BANNER INSPECTION DIALOG */}
      <Dialog
        open={Boolean(inspectBanner)}
        onOpenChange={(open) => {
          if (!open) setInspectBanner(null);
        }}
      >
        <DialogContent
          aria-label={
            inspectBanner
              ? `Visualização em tela cheia do banner ${inspectBanner.name}`
              : "Visualização de banner em tela cheia"
          }
          className="flex max-h-[90vh] w-[calc(100vw-2rem)] max-w-5xl flex-col gap-0 overflow-hidden overscroll-contain rounded-3xl border border-white/20 bg-zinc-950 p-0 shadow-[0_0_40px_var(--theme-glow)]"
        >
          {inspectBanner && (
            <>
              <DialogHeader className="flex flex-row items-center justify-between space-y-0 border-b border-white/10 bg-zinc-900/80 px-6 py-4 pr-14 text-left">
                <div className="flex flex-wrap items-center gap-3 min-w-0">
                  <span className={cn("rounded-md border px-2.5 py-0.5 text-xs font-black uppercase tracking-wider", getRarityStyle(inspectBanner.rarity))}>
                    {RARITY_LABELS_PT[inspectBanner.rarity]}
                  </span>
                  {inspectBanner.gameTag && (
                    <span className="rounded-md border border-secondary/40 bg-secondary/15 px-2 py-0.5 text-xs font-bold text-secondary">
                      🎮 {inspectBanner.gameTag}
                    </span>
                  )}
                  <DialogTitle className="text-base sm:text-lg font-black uppercase text-white">
                    {inspectBanner.name}
                  </DialogTitle>
                </div>
              </DialogHeader>

              <div className="relative aspect-[4/1] w-full overflow-hidden bg-black">
                {inspectBanner.assetUrl && (
                  <>
                    <Image
                      src={inspectBanner.assetUrl}
                      alt={inspectBanner.name}
                      fill
                      priority
                      unoptimized
                      className="object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-zinc-950/80 via-transparent to-transparent" />
                    <BannerFxOverlay
                      effectType={inspectBanner.effectType}
                      bannerId={inspectBanner.id}
                    />
                  </>
                )}
              </div>

              <DialogFooter className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-t border-white/10 bg-zinc-900/90 p-6 sm:space-x-0">
                <div className="flex flex-col space-y-1 text-left">
                  <span className="text-xs font-mono font-bold text-zinc-400">
                    Desbloqueado no Nível {inspectBanner.level} da Guilda
                  </span>
                  <DialogDescription className="text-xs sm:text-sm text-zinc-200 italic">
                    {inspectBanner.description}
                  </DialogDescription>
                </div>

                <div className="flex items-center gap-3 self-end sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setInspectBanner(null)}
                    className="no-theme min-h-11 sm:min-h-10 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-bold text-white hover:bg-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
                  >
                    Fechar
                  </button>
                  {isLeader && isGuildRewardUnlocked(inspectBanner.level, guildLevel) && (
                    <button
                      type="button"
                      onClick={() => {
                        handleDirectEquip(inspectBanner);
                        setInspectBanner(null);
                      }}
                      className="no-theme flex min-h-11 sm:min-h-10 items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-xs font-black uppercase tracking-wider text-primary-foreground shadow-[0_0_15px_var(--theme-glow)] hover:brightness-110 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-900"
                    >
                      <Check aria-hidden="true" className="h-4 w-4" />
                      Equipar na Sede
                    </button>
                  )}
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
