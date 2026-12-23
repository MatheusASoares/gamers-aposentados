export interface AuthSessionLike {
    user?: {
        id?: string | null;
    } | null;
}

export interface GuildRadarMemberDTO {
    name: string;
    image: string | null;
    level: number;
}

export interface GuildRadarDTO {
    guildId: string;
    guildName: string;
    guildSlug: string;
    guildLevel: number;
    equippedEmblem: string | null;
    questMode: string;
    members: GuildRadarMemberDTO[];
    activeGames: Array<{
        poolId: string;
        questType: "MAIN" | "SIDE";
        gameId: string;
        title: string;
        coverUrl: string | null;
    }>;
}

export interface GuildSelectorItemDTO {
    id: string;
    name: string;
    slug: string;
    level: number;
}

export interface RadarPoolQueryRow {
    id: string;
    guild_id: string | null;
    type: string;
    winner_game: {
        id: string;
        title: string;
        cover_url: string | null;
    } | null;
}

export interface RadarGuildQueryRow {
    id: string;
    name: string;
    slug: string;
    level: number;
    equipped_emblem: string | null;
    quest_mode: string;
    members: Array<{
        user: {
            name: string | null;
            username: string | null;
            image: string | null;
            level: number | null;
        };
    }>;
    pools: Array<{
        id: string;
        type: string;
        winner_game: {
            id: string;
            title: string;
            cover_url: string | null;
        } | null;
    }>;
}

export function attachLatestPoolsToRadarGuilds(
    guilds: Array<Omit<RadarGuildQueryRow, "pools">>,
    pools: RadarPoolQueryRow[]
): RadarGuildQueryRow[] {
    const poolsByGuildId = new Map<string, RadarGuildQueryRow["pools"]>();

    for (const pool of pools) {
        if (!pool.guild_id) continue;
        const list = poolsByGuildId.get(pool.guild_id);
        const mappedPool = {
            id: pool.id,
            type: pool.type,
            winner_game: pool.winner_game,
        };
        if (list) {
            list.push(mappedPool);
        } else {
            poolsByGuildId.set(pool.guild_id, [mappedPool]);
        }
    }

    return guilds.map((guild) => ({
        ...guild,
        pools: poolsByGuildId.get(guild.id) ?? [],
    }));
}

export function mapGuildToRadarDTO(guild: RadarGuildQueryRow): GuildRadarDTO {
    const latestMain = guild.pools.find((p) => p.type === "MAIN_QUEST" && p.winner_game);
    const latestSide =
        guild.quest_mode !== "ONLY_MAIN"
            ? guild.pools.find((p) => p.type === "SIDE_QUEST" && p.winner_game)
            : undefined;

    const activeGames: GuildRadarDTO["activeGames"] = [];
    if (latestMain?.winner_game) {
        activeGames.push({
            poolId: latestMain.id,
            questType: "MAIN",
            gameId: latestMain.winner_game.id,
            title: latestMain.winner_game.title,
            coverUrl: latestMain.winner_game.cover_url,
        });
    }
    if (latestSide?.winner_game) {
        activeGames.push({
            poolId: latestSide.id,
            questType: "SIDE",
            gameId: latestSide.winner_game.id,
            title: latestSide.winner_game.title,
            coverUrl: latestSide.winner_game.cover_url,
        });
    }

    return {
        guildId: guild.id,
        guildName: guild.name,
        guildSlug: guild.slug,
        guildLevel: guild.level,
        equippedEmblem: guild.equipped_emblem,
        questMode: guild.quest_mode,
        members: guild.members.map((m) => ({
            name: m.user.name || m.user.username || "Gamer",
            image: m.user.image,
            level: m.user.level || 1,
        })),
        activeGames,
    };
}

export async function loadOtherGuildsRadar(
    deps: {
        getSession: () => Promise<AuthSessionLike | null>;
        findGuilds: (where?: { id: { not: string } }) => Promise<RadarGuildQueryRow[]>;
    },
    currentGuildId?: string
): Promise<GuildRadarDTO[]> {
    const session = await deps.getSession();
    if (!session?.user?.id) {
        return [];
    }

    const guilds = await deps.findGuilds(
        currentGuildId ? { id: { not: currentGuildId } } : undefined
    );
    return guilds.map(mapGuildToRadarDTO);
}

export async function loadAllGuildsForSelector(deps: {
    getSession: () => Promise<AuthSessionLike | null>;
    findGuilds: () => Promise<GuildSelectorItemDTO[]>;
}): Promise<GuildSelectorItemDTO[]> {
    const session = await deps.getSession();
    if (!session?.user?.id) {
        return [];
    }

    return deps.findGuilds();
}
