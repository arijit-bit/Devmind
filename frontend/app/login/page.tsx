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
    <main className="relative min-h-screen overflow-hidden bg-background text-foreground selection:bg-primary/30">
      {/* Dynamic Animated Background */}
      <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden">
        <div className="absolute left-[5%] top-[10%] h-[400px] w-[400px] animate-float rounded-full bg-primary/20 mix-blend-screen blur-[100px] will-change-transform" />
        <div className="absolute right-[5%] top-[30%] h-[500px] w-[500px] animate-float rounded-full bg-sky-500/15 mix-blend-screen blur-[120px] will-change-transform" style={{ animationDelay: "2s" }} />
        <div className="absolute bottom-[-10%] left-[20%] h-[450px] w-[450px] animate-float rounded-full bg-indigo-500/20 mix-blend-screen blur-[100px] will-change-transform" style={{ animationDelay: "4s" }} />
        <div className="absolute inset-0 bg-background/60 backdrop-blur-[2px]"></div>
      </div>

      <div className="relative z-10 mx-auto grid min-h-screen w-full max-w-7xl grid-cols-1 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8 lg:px-8">
        
        {/* Left Section - Hero / Branding */}
        <section className="hidden min-h-full flex-col justify-between overflow-hidden rounded-[2.5rem] border border-white/10 bg-gradient-to-br from-indigo-950/90 via-slate-900/95 to-black/95 p-10 text-white shadow-2xl relative lg:flex xl:p-14">
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"></div>
          
          <div className="relative z-10 space-y-8">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-[0.2em] text-white/90 uppercase shadow-sm backdrop-blur-md transition-all hover:bg-white/10">
              <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_10px_rgba(34,211,238,0.8)]"></span>
              DevMind Workspace
            </div>
            <div className="max-w-xl space-y-6">
              <h1 className="font-heading text-4xl font-bold leading-[1.15] tracking-tight xl:text-[3.5rem]">
                Build faster with a <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-blue-400 to-indigo-400 animate-gradient">focused AI</span> workspace.
              </h1>
              <p className="max-w-lg text-base leading-relaxed text-slate-300 xl:text-lg font-light">
                DevMind connects your conversations, project context, and implementation flow, empowering your team to move with less friction and deeper focus.
              </p>
            </div>
          </div>

          <div className="relative z-10 space-y-4">
            {productHighlights.map((item, idx) => (
              <div
                key={item}
                className="group flex items-start gap-4 rounded-2xl border border-white/5 bg-white/5 px-5 py-4 backdrop-blur-md transition-all duration-300 hover:border-white/20 hover:bg-white/10 hover:shadow-lg hover:-translate-y-1"
                style={{ animationDelay: `${idx * 150}ms` }}
              >
                <div className="mt-1 h-3 w-3 shrink-0 rounded-full bg-gradient-to-br from-cyan-300 to-blue-500 shadow-[0_0_15px_rgba(103,232,249,0.6)] group-hover:shadow-[0_0_20px_rgba(103,232,249,0.9)] transition-shadow duration-300" />
                <p className="text-sm leading-6 text-slate-200 xl:text-[15px] font-medium">{item}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Right Section - Login Form */}
        <section className="flex items-center justify-center py-6 sm:py-10 lg:py-12">
          <div className="w-full max-w-md relative group">
            {/* Animated Glow Behind Card */}
            <div className="absolute -inset-1 rounded-[2.5rem] bg-gradient-to-r from-primary/30 via-sky-500/30 to-indigo-500/30 opacity-40 blur-xl transition duration-1000 group-hover:opacity-70 animate-gradient"></div>
            
            <div className="relative rounded-[2rem] border border-border/50 bg-card/60 p-8 shadow-2xl glass sm:p-10 transition-all duration-300">
              <div className="mb-10 space-y-4 text-center">
                <div className="mx-auto inline-flex items-center justify-center rounded-2xl bg-primary/10 p-3 mb-2 text-primary ring-1 ring-primary/20">
                  <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <h2 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl text-foreground">
                  Welcome back
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Enter your credentials to access your unified AI workspace.
                </p>
              </div>

              {/* Mobile highlights (hidden on lg) */}
              <div className="mb-8 flex flex-col gap-3 lg:hidden">
                {productHighlights.slice(0, 2).map((item) => (
                  <div key={item} className="rounded-xl border border-border/50 bg-background/40 px-4 py-3 text-sm text-muted-foreground flex items-center gap-3 shadow-sm">
                    <div className="h-2 w-2 rounded-full bg-primary" />
                    {item}
                  </div>
                ))}
              </div>

              <form onSubmit={handleLogin} className="space-y-6">
                <div className="space-y-2.5 relative group/input">
                  <Label htmlFor="email" className="text-sm font-semibold text-foreground/80 transition-colors group-focus-within/input:text-primary">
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
                      className="h-[3.25rem] rounded-xl border-border/60 bg-background/50 px-4 pl-11 text-[15px] shadow-sm transition-all duration-200 placeholder:text-muted-foreground/50 hover:bg-background/80 focus:bg-background focus:ring-2 focus:ring-primary/20 focus-visible:border-primary"
                    />
                    <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/60 transition-colors group-focus-within/input:text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>

                <div className="space-y-2.5 relative group/input">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password" className="text-sm font-semibold text-foreground/80 transition-colors group-focus-within/input:text-primary">
                      Password
                    </Label>
                    <Link href="#" className="text-xs font-medium text-primary hover:text-primary/80 transition-colors">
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
                      className="h-[3.25rem] rounded-xl border-border/60 bg-background/50 px-4 pl-11 text-[15px] shadow-sm transition-all duration-200 placeholder:text-muted-foreground/50 hover:bg-background/80 focus:bg-background focus:ring-2 focus:ring-primary/20 focus-visible:border-primary"
                    />
                    <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground/60 transition-colors group-focus-within/input:text-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="relative group h-[3.25rem] w-full overflow-hidden rounded-xl bg-primary text-[15px] font-semibold text-primary-foreground shadow-[0_8px_20px_rgba(79,70,229,0.3)] transition-all hover:shadow-[0_12px_25px_rgba(79,70,229,0.45)] hover:-translate-y-0.5"
                  disabled={loading}
                >
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    {loading ? (
                      <>
                        <svg className="h-5 w-5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        Authenticating...
                      </>
                    ) : (
                      <>
                        Sign In
                        <svg className="h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                        </svg>
                      </>
                    )}
                  </span>
                  <div className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-1000 group-hover:translate-x-full"></div>
                </Button>
              </form>

              <div className="mt-8 text-center text-[14px] text-muted-foreground">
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
