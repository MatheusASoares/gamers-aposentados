import type { RollSnapshot } from "@/types/builds-lottery";

export function formatShareMarkdown(
    snapshot: RollSnapshot,
    shareUrl?: string,
    guildName?: string | null,
): string {
    const lines = [
        `🎲 **BUILDS LOTTERY — ${snapshot.gameTitle.toUpperCase()}**`,
        `📌 *${snapshot.seasonLabel}* (Patch \`${snapshot.patchVersion}\`)`,
        guildName ? `🛡️ Guilda: **${guildName}**` : null,
        `🧙 Personagem: **${snapshot.characterName}**`,
        "",
        ...snapshot.slots.map((s) => `• **${s.slotLabel}:** ${s.nodeName}`),
        snapshot.chaosModifier
            ? `\n🔥 **MODO CAOS (${snapshot.chaosModifier.title}):** ${snapshot.chaosModifier.restriction}`
            : null,
        shareUrl ? `\n🔗 Abrir semente: ${shareUrl}` : null,
    ].filter((line): line is string => line !== null);

    return lines.join("\n");
}

function wrapText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    maxWidth: number,
    lineHeight: number,
): number {
    const words = text.split(" ");
    let line = "";
    let currentY = y;

    for (let i = 0; i < words.length; i++) {
        const testLine = line + words[i] + " ";
        const metrics = ctx.measureText(testLine);
        if (metrics.width > maxWidth && i > 0) {
            ctx.fillText(line.trim(), x, currentY);
            line = words[i] + " ";
            currentY += lineHeight;
        } else {
            line = testLine;
        }
    }
    if (line.trim()) {
        ctx.fillText(line.trim(), x, currentY);
        currentY += lineHeight;
    }
    return currentY;
}

export async function renderBuildCardToBlob(
    snapshot: RollSnapshot,
    guildName?: string | null,
): Promise<Blob | null> {
    if (typeof document === "undefined") return null;

    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = snapshot.chaosModifier ? 680 : 560;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    bgGrad.addColorStop(0, "#0b0714");
    bgGrad.addColorStop(0.55, "#150924");
    bgGrad.addColorStop(1, "#06111c");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer neon border
    ctx.strokeStyle = "#bd0df2";
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

    // Left accent bar
    ctx.fillStyle = "#06b6d4";
    ctx.fillRect(18, 18, 10, canvas.height - 36);

    // Header
    ctx.fillStyle = "#06b6d4";
    ctx.font = "bold 20px sans-serif";
    ctx.fillText(
        `GAMERS APOSENTADOS • BUILDS LOTTERY${guildName ? ` • ${guildName.toUpperCase()}` : ""}`,
        56,
        68,
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 44px sans-serif";
    ctx.fillText(snapshot.gameTitle.toUpperCase(), 56, 124);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText(`${snapshot.seasonLabel} • Patch ${snapshot.patchVersion}`, 56, 160);

    // Character Nameplate
    ctx.fillStyle = "rgba(189, 13, 242, 0.16)";
    ctx.fillRect(56, 186, canvas.width - 112, 58);
    ctx.strokeStyle = "rgba(189, 13, 242, 0.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 186, canvas.width - 112, 58);

    ctx.fillStyle = "#f0abfc";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(`🧙 ${snapshot.characterName}`, 76, 224);

    // Slots Grid
    const cols = snapshot.slots.length;
    const gap = 20;
    const totalWidth = canvas.width - 112;
    const cardWidth = (totalWidth - gap * (cols - 1)) / cols;
    const startY = 274;
    const cardHeight = 165;

    snapshot.slots.forEach((slot, idx) => {
        const x = 56 + idx * (cardWidth + gap);
        ctx.fillStyle = "rgba(24, 24, 27, 0.9)";
        ctx.fillRect(x, startY, cardWidth, cardHeight);
        ctx.strokeStyle = "rgba(6, 182, 212, 0.45)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x, startY, cardWidth, cardHeight);

        ctx.fillStyle = "#22d3ee";
        ctx.font = "bold 16px sans-serif";
        ctx.fillText(slot.slotLabel.toUpperCase(), x + 18, startY + 34);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 25px sans-serif";
        wrapText(ctx, slot.nodeName, x + 18, startY + 76, cardWidth - 36, 30);

        if (slot.tags.length > 0) {
            ctx.fillStyle = "#a1a1aa";
            ctx.font = "bold 15px sans-serif";
            ctx.fillText(slot.tags.slice(0, 3).map((t) => `#${t}`).join("  "), x + 18, startY + 144);
        }
    });

    // Chaos Modifier Footer
    if (snapshot.chaosModifier) {
        const chaosY = 470;
        ctx.fillStyle = "rgba(225, 29, 72, 0.16)";
        ctx.fillRect(56, chaosY, totalWidth, 128);
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 2;
        ctx.strokeRect(56, chaosY, totalWidth, 128);

        ctx.fillStyle = "#fda4af";
        ctx.font = "bold 22px sans-serif";
        ctx.fillText(
            `🔥 MODO CAOS [${snapshot.chaosModifier.difficulty}]: ${snapshot.chaosModifier.title}`,
            76,
            chaosY + 40,
        );

        ctx.fillStyle = "#ffe4e6";
        ctx.font = "20px sans-serif";
        wrapText(ctx, snapshot.chaosModifier.restriction, 76, chaosY + 78, totalWidth - 40, 26);
    }

    return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), "image/png");
    });
}
