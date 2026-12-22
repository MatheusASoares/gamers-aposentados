"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { authenticate } from "@/app/lib/actions";
import { useActionState, useState } from "react";
import { Rocket, Mail, Lock, Eye, EyeOff } from "lucide-react";
import { signIn } from "next-auth/react";

interface LoginModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSwitchToRegister: () => void;
    notice?: string | null;
}

interface LoginModalFormProps {
    onSwitchToRegister: () => void;
    notice?: string | null;
}

function LoginModalForm({ onSwitchToRegister, notice }: LoginModalFormProps) {
    const [errorMessage, formAction, isPending] = useActionState(authenticate, undefined);
    const [showPassword, setShowPassword] = useState(false);

    return (
        <div className="relative p-8">
            <div className="mb-6 flex flex-col items-center">
                <div className="bg-primary/10 mb-2 rounded-lg p-2">
                    <Rocket className="text-primary h-6 w-6" />
                </div>
                <h2 className="text-xl font-bold tracking-tight">Entrar na Aventura</h2>
                <p className="text-muted-foreground mt-1 text-sm">
                    Insira suas credenciais para acessar seu painel.
                </p>
            </div>

            {notice && !errorMessage && (
                <div
                    role="status"
                    aria-live="polite"
                    className="mb-4 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-center text-sm text-emerald-400"
                >
                    {notice}
                </div>
            )}

            <form action={formAction} className="space-y-4">
                <div className="space-y-2">
                    <Label
                        htmlFor="login-modal-email"
                        className="text-muted-foreground ml-1 text-xs font-medium tracking-wider uppercase"
                    >
                        E-mail
                    </Label>
                    <div className="group relative">
                        <Mail className="text-muted-foreground group-focus-within:text-primary absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transition-colors" />
                        <Input
                            id="login-modal-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="voce@exemplo.com"
                            className="bg-background/50 border-input pl-10"
                            required
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label
                        htmlFor="login-modal-password"
                        className="text-muted-foreground ml-1 text-xs font-medium tracking-wider uppercase"
                    >
                        Senha
                    </Label>
                    <div className="group relative">
                        <Lock className="text-muted-foreground group-focus-within:text-primary absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transition-colors" />
                        <Input
                            id="login-modal-password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder="••••••••"
                            className="bg-background/50 border-input pr-10 pl-10"
                            required
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            aria-label={showPassword ? "Ocultar senha" : "Exibir senha"}
                            aria-pressed={showPassword}
                            className="text-muted-foreground hover:text-foreground focus-visible:ring-primary absolute top-1/2 right-3 -translate-y-1/2 rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        >
                            {showPassword ? (
                                <EyeOff className="h-4 w-4" aria-hidden="true" />
                            ) : (
                                <Eye className="h-4 w-4" aria-hidden="true" />
                            )}
                        </button>
                    </div>
                </div>

                <Button
                    type="submit"
                    className="bg-primary hover:bg-primary/90 w-full font-bold"
                    disabled={isPending}
                >
                    {isPending ? "Entrando..." : "Entrar na Aventura"}
                    {!isPending && <Rocket className="ml-2 h-4 w-4" />}
                </Button>

                <div
                    className="flex min-h-[1.25rem] items-center justify-center"
                    aria-live="polite"
                    aria-atomic="true"
                >
                    {errorMessage && (
                        <p role="alert" className="w-full text-center text-sm text-red-500">
                            {errorMessage}
                        </p>
                    )}
                </div>
            </form>

            <div className="relative py-4">
                <div className="absolute inset-0 flex items-center">
                    <div className="border-border w-full border-t"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card text-muted-foreground px-2 font-medium">
                        Ou continue sua jornada com
                    </span>
                </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
                <Button
                    type="button"
                    variant="outline"
                    className="relative w-full gap-2"
                    onClick={() => signIn("google")}
                >
                    <svg
                        aria-hidden="true"
                        className="h-5 w-5"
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
            </div>

            <div className="pt-4 text-center">
                <p className="text-muted-foreground text-sm">
                    Novo na guilda?
                    <button
                        type="button"
                        onClick={onSwitchToRegister}
                        className="text-primary focus-visible:ring-primary ml-1 rounded-sm font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none"
                    >
                        Junte-se a nós
                    </button>
                </p>
            </div>
        </div>
    );
}

export function LoginModal({ open, onOpenChange, onSwitchToRegister, notice }: LoginModalProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="bg-card border-border border-primary/20 overflow-hidden p-0 sm:max-w-md"
                onInteractOutside={(e) => e.preventDefault()}
            >
                <DialogTitle className="sr-only font-bold">Entrar na sua conta</DialogTitle>
                <DialogDescription className="sr-only">
                    Insira suas credenciais para acessar sua conta no Gamers Aposentados.
                </DialogDescription>
                {open && (
                    <LoginModalForm
                        onSwitchToRegister={onSwitchToRegister}
                        notice={notice}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
