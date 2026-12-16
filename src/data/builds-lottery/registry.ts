import type { GameLotteryCatalog, SupportedGameId } from "@/types/builds-lottery";
import { DIABLO_4_CATALOG } from "./catalogs/diablo-4.s16";
import { POE_2_CATALOG } from "./catalogs/poe-2.v1_0";
import { LAST_EPOCH_CATALOG } from "./catalogs/last-epoch.s5";
import { TITAN_QUEST_2_CATALOG } from "./catalogs/titan-quest-2.v1_0";
import { NRFTW_CATALOG } from "./catalogs/nrftw.dez2026-attributes";

export const ACTIVE_GAME_CATALOGS: Record<SupportedGameId, GameLotteryCatalog> = {
    "diablo-4": DIABLO_4_CATALOG,
    "poe-2": POE_2_CATALOG,
    "last-epoch": LAST_EPOCH_CATALOG,
    "titan-quest-2": TITAN_QUEST_2_CATALOG,
    "no-rest-for-the-wicked": NRFTW_CATALOG,
};

export const GAME_CATALOG_LIST: GameLotteryCatalog[] = [
    DIABLO_4_CATALOG,
    POE_2_CATALOG,
    LAST_EPOCH_CATALOG,
    TITAN_QUEST_2_CATALOG,
    NRFTW_CATALOG,
];

export function getGameCatalog(gameId: string | undefined | null): GameLotteryCatalog {
    if (gameId && Object.prototype.hasOwnProperty.call(ACTIVE_GAME_CATALOGS, gameId)) {
        return ACTIVE_GAME_CATALOGS[gameId as SupportedGameId];
    }
    return DIABLO_4_CATALOG;
}
