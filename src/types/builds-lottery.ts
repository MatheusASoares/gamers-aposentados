export type SupportedGameId =
    | "diablo-4"
    | "poe-2"
    | "last-epoch"
    | "titan-quest-2"
    | "no-rest-for-the-wicked";

export type CatalogSystemModel =
    | "class-to-skill"
    | "class-ascendancy-weapon-gem"
    | "class-mastery-skill"
    | "dual-mastery-skill"
    | "attribute-based"
    | "class-based";

export type SlotRole =
    | "primaryClass"
    | "secondaryClass"
    | "specialization"
    | "weaponCategory"
    | "mainSkill"
    | "armorWeight";

export interface PatchTransitionNotice {
    badgeText: string;
    description: string;
    nextSystemModel: CatalogSystemModel;
}

export interface PatchMetadata {
    patchVersion: string;
    seasonLabel: string;
    updatedAtLabel: string;
    transitionNotice?: PatchTransitionNotice;
}

export interface PlannerLink {
    label: string;
    domain: string;
    urlTemplate: string;
}

export interface CatalogNode {
    id: string;
    name: string;
    slotRole: SlotRole;
    description?: string;
    tags: string[];
    themeColor?: string;
    iconKey?: string;
    parentIds?: string[];
    exclusiveParentId?: string;
    affinityClassIds?: string[];
    isOffensiveBuildDefining: boolean;
    isActionEquipable: boolean;
}

export interface SlotDefinition {
    slotKey: string;
    label: string;
    slotRole: SlotRole;
    dependsOnSlots: string[];
    distinctFromSlot?: string;
    filterableInExclusions: boolean;
}

export interface ChaosModifier {
    id: string;
    title: string;
    restriction: string;
    difficulty: "SPICY" | "BRUTAL" | "INSANE";
}

export interface NameGeneratorPool {
    prefixesByTag: Record<string, string[]>;
    cores: string[];
    titlesByArchetype: Record<string, string[]>;
}

export interface GameLotteryCatalog {
    gameId: SupportedGameId;
    title: string;
    shortTitle: string;
    systemModel: CatalogSystemModel;
    patchMeta: PatchMetadata;
    plannerLinks: PlannerLink[];
    slots: SlotDefinition[];
    nodesBySlot: Record<string, CatalogNode[]>;
    nameGeneratorPool: NameGeneratorPool;
    chaosModifiers: ChaosModifier[];
}

export interface RolledSlotEntry {
    slotKey: string;
    slotLabel: string;
    slotRole: SlotRole;
    nodeId: string;
    nodeName: string;
    description?: string;
    tags: string[];
    themeColor?: string;
}

export interface RollSnapshot {
    gameId: SupportedGameId;
    gameTitle: string;
    patchVersion: string;
    seasonLabel: string;
    systemModel: CatalogSystemModel;
    slots: RolledSlotEntry[];
    chaosModifier: ChaosModifier | null;
    characterName: string;
    fingerprint: string;
    rolledAt: string;
}

export type SlotLockReason = "manual" | "auto-parent";

export interface SlotLockEntry {
    locked: boolean;
    reason?: SlotLockReason;
    lockedBySlotKey?: string;
}

export type LotteryLockMap = Record<string, SlotLockEntry>;

export interface LotteryFilterState {
    offensiveOnly: boolean;
    excludedNodeIds: string[];
    respectClassAffinity: boolean;
}

export interface PoolViabilityResult {
    isViable: boolean;
    totalCombinations: number;
    reason?: string;
    blockingSlotKey?: string;
}

export interface SessionHistoryItem {
    id: string;
    snapshot: RollSnapshot;
    savedAt: string;
}

export type SavedBuildStatusValue = "THEORYCRAFTING" | "PLAYING" | "COMPLETED" | "DROPPED";

export type BuildChallengeStatusValue = "PENDING" | "ACCEPTED" | "COMPLETED" | "DECLINED";

export interface SavedBuildDTO {
    id: string;
    userId: string;
    gameId: SupportedGameId;
    patchVersion: string;
    seasonLabel: string;
    systemModel: CatalogSystemModel;
    rollSnapshot: RollSnapshot;
    isChaosMode: boolean;
    characterName: string;
    customTitle: string;
    notes: string | null;
    externalUrl: string | null;
    status: SavedBuildStatusValue;
    shareCode: string;
    sourceChallengeId: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ChallengeUserSummary {
    id: string;
    name: string | null;
    username: string | null;
    image: string | null;
    equippedFrame: string | null;
}

export interface BuildChallengeDTO {
    id: string;
    challengerId: string;
    recipientId: string;
    guildId: string | null;
    challenger: ChallengeUserSummary;
    recipient: ChallengeUserSummary;
    gameId: SupportedGameId;
    patchVersion: string;
    seasonLabel: string;
    systemModel: CatalogSystemModel;
    rollSnapshot: RollSnapshot;
    isChaosMode: boolean;
    characterName: string;
    challengerNote: string | null;
    status: BuildChallengeStatusValue;
    shareCode: string;
    acceptedAt: string | null;
    completedAt: string | null;
    proofNote: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface ChallengeMemberOption {
    userId: string;
    name: string;
    username: string | null;
    image: string | null;
    source: "guild" | "platform";
}
