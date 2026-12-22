"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { register } from "@/app/lib/actions";
import { INITIAL_REGISTER_STATE } from "@/lib/auth-validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "next-auth/react";
import {
    Card,
    CardHeader,
    CardContent,
    CardFooter,
    CardTitle,
    CardDescription,
} from "@/components/ui/card";

export default function RegisterForm() {
    const [state, formAction, isPending] = useActionState(register, INITIAL_REGISTER_STATE);
    const router = useRouter();
    const handledSuccessRef = useRef(false);

    useEffect(() => {
        if (state.status === "success" && !handledSuccessRef.current) {
            handledSuccessRef.current = true;
            router.push("/login");
        }
    }, [state, router]);

    return (
        <form action={formAction} className="space-y-3">
            <Card className="mx-auto w-full max-w-sm">
                <CardHeader>
                    <CardTitle className="text-2xl">Criar conta</CardTitle>
                    <CardDescription>Crie sua conta para começar.</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4">
                    <div className="grid gap-2">
                        <Label htmlFor="username">Nome de usuário</Label>
                        <Input
                            id="username"
                            type="text"
                            name="username"
                            autoComplete="username"
                            placeholder="GamerAposentado"
                            required
                            minLength={3}
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="email">E-mail</Label>
                        <Input
                            id="email"
                            type="email"
                            name="email"
                            autoComplete="email"
                            placeholder="voce@exemplo.com"
                            required
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label htmlFor="password">Senha</Label>
                        <Input
                            id="password"
                            type="password"
                            name="password"
                            autoComplete="new-password"
                            required
                            minLength={6}
                        />
                    </div>
                </CardContent>
                <CardFooter className="flex flex-col gap-4">
                    <Button type="submit" className="w-full" disabled={isPending}>
                        {isPending ? "Criando conta..." : "Cadastrar"}
                    </Button>

                    <div className="relative w-full">
                        <div className="absolute inset-0 flex items-center">
                            <span className="w-full border-t" />
                        </div>
                        <div className="relative flex justify-center text-xs uppercase">
                            <span className="bg-card text-muted-foreground px-2">Ou entre com</span>
                        </div>
                    </div>

                    <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => signIn("google")}
                    >
                        <svg
                            aria-hidden="true"
                            className="mr-2 h-4 w-4"
                            viewBox="0 0 24 24"
                            xmlns="http://www.w3.org/2000/svg"
                        >
                            <path
                                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                fill="#4285F4"
                            />
                            <path
                                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                fill="#34A853"
                            />
                            <path
                                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                fill="#FBBC05"
                            />
                            <path
                                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                fill="#EA4335"
                            />
                        </svg>
                        Google
                    </Button>

                    <div className="text-center text-sm">
                        Já tem uma conta?{" "}
                        <Link
                            href="/login"
                            className="hover:text-primary underline underline-offset-4"
                        >
                            Entrar
                        </Link>
                    </div>
                    <div
                        className="flex min-h-[1.25rem] items-center justify-center"
                        aria-live="polite"
                        aria-atomic="true"
                    >
                        {state.status === "error" && (
                            <p role="alert" className="text-center text-sm text-red-500">
                                {state.message}
                            </p>
                        )}
                        {state.status === "success" && (
                            <p role="status" className="text-center text-sm text-emerald-400">
                                {state.message}
                            </p>
                        )}
                    </div>
                </CardFooter>
            </Card>
        </form>
    );
}
