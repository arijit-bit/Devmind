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
    <main className="relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-background text-foreground selection:bg-primary/30 px-4 sm:px-6">
      {/* Dynamic Animated Background */}
      <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden">
        <div className="absolute left-[5%] top-[10%] h-[400px] w-[400px] animate-float rounded-full bg-primary/20 mix-blend-screen blur-[100px] will-change-transform" />
        <div className="absolute right-[5%] top-[30%] h-[500px] w-[500px] animate-float rounded-full bg-sky-500/15 mix-blend-screen blur-[120px] will-change-transform" style={{ animationDelay: "2s" }} />
        <div className="absolute bottom-[-10%] left-[20%] h-[450px] w-[450px] animate-float rounded-full bg-indigo-500/20 mix-blend-screen blur-[100px] will-change-transform" style={{ animationDelay: "4s" }} />
        <div className="absolute inset-0 bg-background/60 backdrop-blur-[2px]"></div>
      </div>

      <div className="relative z-10 flex h-[92dvh] max-h-[850px] w-full max-w-6xl flex-col overflow-hidden rounded-[2rem] border border-border/50 bg-card/40 shadow-2xl backdrop-blur-2xl lg:h-[85dvh] lg:grid lg:grid-cols-[1.1fr_0.9fr]">
        
        {/* Left Section - Hero / Branding (Scrolls) */}
        <section className="flex-1 overflow-y-auto bg-gradient-to-br from-indigo-950/90 via-slate-900/95 to-black/95 p-6 text-white sm:p-8 lg:p-12 xl:p-14 relative flex flex-col justify-between custom-scrollbar border-b lg:border-b-0 lg:border-r border-white/10">
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent pointer-events-none"></div>
          
          <div className="relative z-10 space-y-6 lg:space-y-8 mb-8 lg:mb-0">
            <div className="hidden sm:inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/5 px-3 py-1 lg:px-4 lg:py-1.5 text-[10px] lg:text-xs font-semibold tracking-[0.2em] text-white/90 uppercase shadow-sm backdrop-blur-md transition-all hover:bg-white/10">
              <span className="h-1.5 w-1.5 lg:h-2 lg:w-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_10px_rgba(34,211,238,0.8)]"></span>
              DevMind Workspace
            </div>
            <div className="max-w-xl space-y-3 lg:space-y-6">
              <h1 className="font-heading text-3xl font-bold leading-[1.15] tracking-tight sm:text-4xl xl:text-[3.25rem]">
                Build faster with a <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-indigo-400 animate-gradient">focused AI</span> workspace.
              </h1>
              <p className="max-w-lg text-[13px] leading-relaxed text-slate-300 sm:text-base xl:text-lg font-light">
                DevMind connects your conversations, project context, and implementation flow, empowering your team to move with less friction and deeper focus.
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-3 lg:space-y-4">
            {productHighlights.map((item, idx) => (
              <div
                key={item}
                className="group flex items-start gap-3 lg:gap-4 rounded-2xl border border-white/5 bg-white/5 px-4 py-3 backdrop-blur-md transition-all duration-300 hover:border-white/20 hover:bg-white/10 hover:shadow-lg lg:px-5 lg:py-4"
                style={{ animationDelay: `${idx * 150}ms` }}
              >
                <div className="mt-1 h-2 w-2 lg:h-3 lg:w-3 shrink-0 rounded-full bg-gradient-to-br from-cyan-300 to-blue-500 shadow-[0_0_15px_rgba(103,232,249,0.6)] group-hover:shadow-[0_0_20px_rgba(103,232,249,0.9)] transition-shadow duration-300" />
                <p className="text-[13px] leading-5 text-slate-200 lg:text-[15px] lg:leading-6 font-medium">{item}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Right Section - Login Form (Fixed) */}
        <section className="flex shrink-0 items-center justify-center p-6 sm:p-8 lg:p-12 relative overflow-hidden bg-transparent">
          <div className="w-full max-w-sm relative group mx-auto">
            {/* Animated Glow Behind Card (Desktop mostly) */}
            <div className="absolute -inset-1 rounded-[2.5rem] bg-gradient-to-r from-primary/20 via-sky-500/20 to-indigo-500/20 opacity-30 blur-xl transition duration-1000 group-hover:opacity-60 animate-gradient hidden lg:block"></div>
            
            <div className="relative rounded-[2rem] border border-border/40 bg-card/40 p-6 shadow-xl glass sm:p-8 lg:p-10 transition-all duration-300">
              <div className="mb-8 space-y-3 lg:space-y-4 text-center">
                <div className="mx-auto inline-flex items-center justify-center rounded-2xl bg-primary/10 p-2.5 lg:p-3 mb-1 lg:mb-2 text-primary ring-1 ring-primary/20">
                  <svg className="w-6 h-6 lg:w-8 lg:h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl text-foreground">
                  Welcome back
                </h2>
                <p className="text-xs lg:text-sm leading-relaxed text-muted-foreground">
                  Enter your credentials to access your unified AI workspace.
                </p>
              </div>

              <form onSubmit={handleLogin} className="space-y-4 lg:space-y-6">
                <div className="space-y-2 lg:space-y-2.5 relative group/input">
                  <Label htmlFor="email" className="text-xs lg:text-sm font-semibold text-foreground/80 transition-colors group-focus-within/input:text-primary">
                    Email Address
                  </Label>
                  <div className="relative">
                    <Input
                      id="email"
                      type="email"
                      placeholder="name@example.com"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-11 lg:h-[3.25rem] rounded-xl border-border/60 bg-background/50 px-4 pl-10 lg:pl-11 text-sm lg:text-[15px] shadow-sm transition-all duration-200 placeholder:text-muted-foreground/50 hover:bg-background/80 focus:bg-background focus:ring-2 focus:ring-primary/20 focus-visible:border-primary"
                    />
                    <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 lg:h-5 lg:w-5 text-muted-foreground/60 transition-colors group-focus-within/input:text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>

                <div className="space-y-2 lg:space-y-2.5 relative group/input">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-xs lg:text-sm font-semibold text-foreground/80 transition-colors group-focus-within/input:text-primary">
                      Password
                    </Label>
                    <Link href="#" className="text-[11px] lg:text-xs font-medium text-primary hover:text-primary/80 transition-colors">
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type="password"
                      placeholder="••••••••"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-11 lg:h-[3.25rem] rounded-xl border-border/60 bg-background/50 px-4 pl-10 lg:pl-11 text-sm lg:text-[15px] shadow-sm transition-all duration-200 placeholder:text-muted-foreground/50 hover:bg-background/80 focus:bg-background focus:ring-2 focus:ring-primary/20 focus-visible:border-primary"
                    />
                    <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 lg:h-5 lg:w-5 text-muted-foreground/60 transition-colors group-focus-within/input:text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="relative group h-11 lg:h-[3.25rem] w-full mt-2 overflow-hidden rounded-xl bg-primary text-sm lg:text-[15px] font-semibold text-primary-foreground shadow-[0_8px_20px_rgba(79,70,229,0.3)] transition-all hover:shadow-[0_12px_25px_rgba(79,70,229,0.45)] hover:-translate-y-0.5"
                  disabled={loading}
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    {loading ? (
                      <>
                        <svg className="h-4 w-4 lg:h-5 lg:w-5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Authenticating...
                      </>
                    ) : (
                      <>
                        Sign In
                        <svg className="h-3 w-3 lg:h-4 lg:w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                        </svg>
                      </>
                    )}
                  </span>
                  <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-1000 group-hover:translate-x-full"></div>
                </Button>
              </form>

              <div className="mt-6 lg:mt-8 text-center text-xs lg:text-[14px] text-muted-foreground">
                Don&apos;t have an account?{" "}
                <Link href="/register" className="font-semibold text-primary transition-colors hover:text-primary/80">
                  Create one now
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
