"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const productHighlights = [
    "Keep project conversations organized in one place",
    "Move from idea to implementation with less context switching",
    "Pick up your chats on any screen without losing momentum",
  ];

  useEffect(() => {
    if (localStorage.getItem("token")) {
      router.push("/chat");
    }
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const data = await fetchWithAuth("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem("token", data.token);
      localStorage.setItem("user", JSON.stringify(data.user));
      toast.success("Login successful");
      router.push("/chat");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Invalid credentials";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-[-12rem] top-[-10rem] h-72 w-72 rounded-full bg-primary/12 blur-3xl sm:h-96 sm:w-96" />
        <div className="absolute bottom-[-10rem] right-[-8rem] h-72 w-72 rounded-full bg-sky-500/10 blur-3xl sm:h-[26rem] sm:w-[26rem]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(255,255,255,0.16),_transparent_35%),linear-gradient(135deg,rgba(99,102,241,0.05),transparent_45%,rgba(14,165,233,0.08))]" />
      </div>

      <div className="relative mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[1.1fr_0.9fr] lg:px-8">
        <section className="hidden min-h-full flex-col justify-between rounded-[2rem] border border-white/10 bg-[linear-gradient(145deg,rgba(35,39,88,0.96),rgba(20,24,52,0.92))] p-8 text-white shadow-[0_30px_80px_rgba(18,22,56,0.35)] lg:flex xl:p-10">
          <div className="space-y-6">
            <div className="inline-flex w-fit items-center rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium tracking-[0.18em] text-white/80 uppercase backdrop-blur">
              DevMind Workspace
            </div>
            <div className="max-w-xl space-y-4">
              <h1 className="font-heading text-4xl font-semibold leading-tight xl:text-5xl">
                Build faster with a calmer, more focused AI workspace.
              </h1>
              <p className="max-w-lg text-base leading-7 text-white/72 xl:text-lg">
                DevMind keeps your conversations, project context, and implementation flow connected so your team can move with less friction.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {productHighlights.map((item) => (
              <div
                key={item}
                className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/6 px-4 py-4 backdrop-blur-sm"
              >
                <div className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-cyan-300 shadow-[0_0_20px_rgba(103,232,249,0.9)]" />
                <p className="text-sm leading-6 text-white/84 xl:text-[15px]">{item}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/10 p-5 backdrop-blur-sm">
            <p className="text-sm text-white/70">Today’s focus</p>
            <p className="mt-2 text-lg font-medium">
              Log in, reopen your workspace, and continue where your last session ended.
            </p>
          </div>
        </section>

        <section className="flex items-center justify-center py-6 sm:py-10 lg:py-12">
          <div className="w-full max-w-md rounded-[2rem] border border-border/70 bg-card/85 p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] backdrop-blur-xl sm:p-8">
            <div className="mb-8 space-y-5">
              <div className="inline-flex items-center rounded-full border border-primary/15 bg-primary/8 px-3 py-1 text-xs font-semibold tracking-[0.16em] text-primary uppercase">
                Welcome back
              </div>

              <div className="space-y-3">
                <h1 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                  Sign in to DevMind
                </h1>
                <p className="max-w-sm text-sm leading-6 text-muted-foreground sm:text-[15px]">
                  Access your chats, project context, and saved workspace history from one place.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:hidden">
                {productHighlights.map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-border/70 bg-background/80 px-4 py-3 text-sm leading-6 text-muted-foreground"
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="name@example.com"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-12 rounded-xl border-border/80 bg-background/70 px-4 text-base shadow-none transition-colors placeholder:text-muted-foreground/70 focus-visible:border-primary"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-sm font-medium">
                  Password
                </Label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-12 rounded-xl border-border/80 bg-background/70 px-4 text-base shadow-none transition-colors focus-visible:border-primary"
                />
              </div>

              <Button
                type="submit"
                className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-[0_12px_30px_rgba(79,70,229,0.28)] transition-transform hover:-translate-y-0.5 hover:bg-primary/90"
                disabled={loading}
              >
                {loading ? "Authenticating..." : "Sign In"}
              </Button>
            </form>

            <div className="mt-6 text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link href="/register" className="font-medium text-foreground underline underline-offset-4 hover:text-primary">
                Sign up
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
