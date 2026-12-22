import { auth } from "@/auth";
import { handleSignOut } from "@/app/lib/actions";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default async function UserMenu() {
    const session = await auth();

    if (!session?.user) {
        return (
            <div className="flex gap-4">
                <Link href="/login">
                    <Button variant="outline">Entrar</Button>
                </Link>
                <Link href="/register">
                    <Button>Criar conta</Button>
                </Link>
            </div>
        );
    }

    const displayName = session.user.username
        ? `@${session.user.username}`
        : session.user.name || "Usuário";

    return (
        <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">
                Conectado como {displayName}
            </span>
            <form action={handleSignOut}>
                <Button type="submit" variant="outline">Sair</Button>
            </form>
        </div>
    );
}
