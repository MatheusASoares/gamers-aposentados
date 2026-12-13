import type { ChaosModifier } from "@/types/builds-lottery";

export const SHARED_CHAOS_MODIFIERS: ChaosModifier[] = [
    {
        id: "chaos-zero-deaths-act2",
        title: "Pacto de Ferro",
        restriction: "Hardcore Pessoal: Zero mortes permitidas até concluir o Ato 2 (ou nível 35).",
        difficulty: "BRUTAL",
    },
    {
        id: "chaos-dot-only",
        title: "Agonia Lenta",
        restriction: "Foco em Dano Contínuo: Priorize veneno, sangramento, queimadura ou degeneração acima de hits diretos.",
        difficulty: "SPICY",
    },
    {
        id: "chaos-no-guides",
        title: "Cego no Abismo",
        restriction: "Proibido consultar guias, tier lists ou planners externos até o endgame.",
        difficulty: "SPICY",
    },
    {
        id: "chaos-ssf-purist",
        title: "Lobisomem Solitário (SSF)",
        restriction: "Zero trocas com outros jogadores e zero itens herdados de outros personagens da conta.",
        difficulty: "SPICY",
    },
    {
        id: "chaos-glass-cannon",
        title: "Vidro Temperado",
        restriction: "Proibido investir em nós puramente defensivos antes de maximizar o dano da skill principal.",
        difficulty: "BRUTAL",
    },
    {
        id: "chaos-no-movement-skill",
        title: "Botas de Chumbo",
        restriction: "Proibido equipar skills de dash, teleporte ou salto na barra de ação; confie apenas na esquiva base.",
        difficulty: "BRUTAL",
    },
    {
        id: "chaos-blue-gear-challenge",
        title: "Ascetismo Mágico",
        restriction: "Complete toda a campanha equipando no máximo 2 itens Raros/Únicos simultaneamente.",
        difficulty: "INSANE",
    },
    {
        id: "chaos-one-button-dream",
        title: "Foco Monolítico",
        restriction: "Sua skill principal deve causar 90%+ do dano; proibido usar skills secundárias de dano.",
        difficulty: "SPICY",
    },
    {
        id: "chaos-elemental-convert",
        title: "Alquimia Proibida",
        restriction: "Converta ou escale sua build para um elemento secundário fora do arquétipo óbvio da classe.",
        difficulty: "SPICY",
    },
    {
        id: "chaos-no-potion-spam",
        title: "Sede de Sangue",
        restriction: "Use apenas 1 frasco/poção de vida por encontro contra chefes; sustente-se via Leech ou Regeneração.",
        difficulty: "BRUTAL",
    },
    {
        id: "chaos-pacifist-minions",
        title: "Comandante de Poltrona",
        restriction: "Se possuir lacaios/totens/armadilhas, você não pode atacar diretamente com armas.",
        difficulty: "INSANE",
    },
    {
        id: "chaos-speedrun-act",
        title: "Relógio Maldito",
        restriction: "Avance para a próxima zona assim que atingir o nível mínimo recomendado, sem farmar antes do endgame.",
        difficulty: "SPICY",
    },
];
