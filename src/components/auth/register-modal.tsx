"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { register } from "@/app/lib/actions";
import { INITIAL_REGISTER_STATE } from "@/lib/auth-validation";
import { useActionState, useEffect, useRef } from "react";
import { signIn } from "next-auth/react";
import { User, Mail, Lock, Zap } from "lucide-react";

interface RegisterModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSwitchToLogin: () => void;
    onRegistrationSuccess?: (message: string) => void;
}

interface RegisterModalFormProps {
    onSwitchToLogin: () => void;
    onRegistrationSuccess?: (message: string) => void;
}

function RegisterModalForm({ onSwitchToLogin, onRegistrationSuccess }: RegisterModalFormProps) {
    const [state, formAction, isPending] = useActionState(register, INITIAL_REGISTER_STATE);
    const handledSuccessRef = useRef(false);

    useEffect(() => {
        if (state.status === "success" && !handledSuccessRef.current) {
            handledSuccessRef.current = true;
            if (onRegistrationSuccess) {
                onRegistrationSuccess(state.message);
            } else {
                onSwitchToLogin();
            }
        }
    }, [state, onRegistrationSuccess, onSwitchToLogin]);

    return (
        <div className="p-8">
            <div className="mb-6 flex flex-col items-center text-center">
                <div className="bg-primary/10 mb-2 rounded-full p-2">
                    <Zap className="text-primary h-8 w-8" />
                </div>
                <h2 className="text-2xl font-black tracking-tight">Junte-se à Guilda</h2>
                <p className="text-muted-foreground mt-1 text-sm">
                    Crie sua conta e comece sua jornada.
                </p>
            </div>

            <form action={formAction} className="space-y-4">
                <div className="space-y-2">
                    <Label
                        htmlFor="register-modal-username"
                        className="text-muted-foreground text-xs font-medium tracking-wider uppercase"
                    >
                        Nome de Usuário
                    </Label>
                    <div className="group relative">
                        <User className="text-muted-foreground group-focus-within:text-primary absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transition-colors" />
                        <Input
                            id="register-modal-username"
                            name="username"
                            type="text"
                            autoComplete="username"
                            placeholder="Digite seu nome de usuário"
                            className="bg-background/50 border-input pl-10"
                            required
                            minLength={3}
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label
                        htmlFor="register-modal-email"
                        className="text-muted-foreground text-xs font-medium tracking-wider uppercase"
                    >
                        E-mail
                    </Label>
                    <div className="group relative">
                        <Mail className="text-muted-foreground group-focus-within:text-primary absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transition-colors" />
                        <Input
                            id="register-modal-email"
                            name="email"
                            type="email"
                            autoComplete="email"
                            placeholder="seu@email.com"
                            className="bg-background/50 border-input pl-10"
                            required
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <Label
                        htmlFor="register-modal-password"
                        className="text-muted-foreground text-xs font-medium tracking-wider uppercase"
                    >
                        Senha
                    </Label>
                    <div className="group relative">
                        <Lock className="text-muted-foreground group-focus-within:text-primary absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transition-colors" />
                        <Input
                            id="register-modal-password"
                            name="password"
                            type="password"
                            autoComplete="new-password"
                            placeholder="••••••••"
                            className="bg-background/50 border-input pl-10"
                            required
                            minLength={6}
                        />
                    </div>
                </div>

                <Button
                    type="submit"
                    className="bg-primary hover:bg-primary/90 w-full py-6 font-bold"
                    disabled={isPending}
                >
                    {isPending ? "Criando conta..." : "Começar Minha Aventura"}
                    {!isPending && <Zap className="ml-2 h-4 w-4" />}
                </Button>

                <div
                    className="flex min-h-[1.25rem] items-center justify-center"
                    aria-live="polite"
                    aria-atomic="true"
                >
                    {state.status === "error" && (
                        <p role="alert" className="w-full text-center text-sm text-red-500">
                            {state.message}
                        </p>
                    )}
                    {state.status === "success" && (
                        <p role="status" className="w-full text-center text-sm text-emerald-400">
                            {state.message}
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
                        Ou entre com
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

            <div className="pt-6 text-center">
                <p className="text-muted-foreground text-sm">
                    Já faz parte da guilda?
                    <button
                        type="button"
                        onClick={onSwitchToLogin}
                        className="text-primary focus-visible:ring-primary ml-1 rounded-sm font-bold hover:underline focus-visible:ring-2 focus-visible:outline-none"
                    >
                        Entrar na sua conta
                    </button>
                </p>
            </div>
        </div>
    );
}

export function RegisterModal({
    open,
    onOpenChange,
    onSwitchToLogin,
    onRegistrationSuccess,
}: RegisterModalProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="bg-card border-border border-primary/20 overflow-hidden p-0 sm:max-w-md"
                onInteractOutside={(e) => e.preventDefault()}
            >
                <DialogTitle className="sr-only font-bold">Criar uma conta</DialogTitle>
                <DialogDescription className="sr-only">
                    Crie sua conta para se juntar à guilda Gamers Aposentados.
                </DialogDescription>
                {open && (
                    <RegisterModalForm
                        onSwitchToLogin={onSwitchToLogin}
                        onRegistrationSuccess={onRegistrationSuccess}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
