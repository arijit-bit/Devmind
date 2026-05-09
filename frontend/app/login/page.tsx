"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import Link from "next/link";
import { fetchWithAuth } from "@/lib/api";
import Image from "next/image";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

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
    <main className="relative flex h-[100dvh] w-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#1a1c29] via-[#2d1b4e] to-[#120b24] text-white px-4 sm:px-6 font-sans">
      {/* Ambient glowing background elements */}
      <div className="absolute inset-0 z-0 flex items-center justify-center opacity-40 mix-blend-screen pointer-events-none overflow-hidden">
        <div className="absolute top-[10%] right-[10%] h-[500px] w-[500px] animate-pulse rounded-full bg-fuchsia-500/20 blur-[140px]" />
        <div className="absolute bottom-[10%] left-[10%] h-[600px] w-[600px] animate-pulse rounded-full bg-indigo-500/20 blur-[150px]" style={{ animationDelay: "2s" }} />
      </div>

      <div className="relative z-10 flex w-full max-w-6xl flex-col lg:flex-row items-center justify-center gap-8 lg:gap-20">
        
        {/* Avatar Section */}
        <div className="flex w-full lg:w-1/2 flex-col items-center justify-center relative animate-float">
          {/* Avatar Image */}
          <div className="relative w-[280px] h-[280px] sm:w-[360px] sm:h-[360px] lg:w-[460px] lg:h-[460px] drop-shadow-[0_0_60px_rgba(192,132,252,0.3)]">
            <Image 
              src="/echo-avatar.png" 
              alt="Echo 3D Avatar" 
              fill
              className="object-contain"
              priority
            />
          </div>
        </div>

        {/* Login Form Section (Bubbles) */}
        <div className="flex w-full lg:w-1/2 flex-col items-center lg:items-start z-20 space-y-8">
          
          <div className="text-center lg:text-left">
            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold tracking-tight mb-3 text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-300 via-purple-300 to-indigo-300">
              Echo AI
            </h1>
            <p className="text-base sm:text-lg text-purple-200/80 font-medium">
              Your futuristic AI companion. Let's get you connected.
            </p>
          </div>

          <form onSubmit={handleLogin} className="w-full max-w-md flex flex-col gap-5">
            
            {/* App Bubble (Prompt) */}
            <div className="flex w-full justify-start">
              <div className="relative bg-white/10 backdrop-blur-xl border border-white/10 text-white/90 px-5 py-3 rounded-2xl rounded-bl-sm shadow-lg max-w-[80%] text-sm sm:text-base">
                Please enter your email to continue.
              </div>
            </div>

            {/* Email Bubble (Input) */}
            <div className="flex w-full justify-end group">
               <div className="relative w-full max-w-[90%]">
                  <input
                    id="email"
                    type="email"
                    placeholder="name@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-fuchsia-500/10 backdrop-blur-xl border border-fuchsia-500/30 text-white placeholder:text-white/40 px-6 py-4 rounded-[2rem] rounded-br-sm text-base outline-none focus:ring-2 focus:ring-fuchsia-400/50 focus:bg-fuchsia-500/20 transition-all shadow-lg text-right"
                  />
               </div>
            </div>

            {/* App Bubble (Prompt) */}
            <div className="flex w-full justify-start mt-2">
              <div className="relative bg-white/10 backdrop-blur-xl border border-white/10 text-white/90 px-5 py-3 rounded-2xl rounded-bl-sm shadow-lg max-w-[80%] text-sm sm:text-base">
                And your password?
              </div>
            </div>

            {/* Password Bubble (Input) */}
            <div className="flex w-full justify-end group">
               <div className="relative w-full max-w-[90%]">
                  <input
                    id="password"
                    type="password"
                    placeholder="••••••••"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-fuchsia-500/10 backdrop-blur-xl border border-fuchsia-500/30 text-white placeholder:text-white/40 px-6 py-4 rounded-[2rem] rounded-br-sm text-base outline-none focus:ring-2 focus:ring-fuchsia-400/50 focus:bg-fuchsia-500/20 transition-all shadow-lg text-right"
                  />
               </div>
            </div>

            {/* Submit Pill Button */}
            <div className="flex justify-end w-full mt-4">
              <button
                type="submit"
                disabled={loading}
                className="group relative px-8 py-3.5 bg-gradient-to-r from-fuchsia-500 to-indigo-500 rounded-full font-bold text-[15px] sm:text-base text-white shadow-[0_0_25px_rgba(217,70,239,0.4)] hover:shadow-[0_0_40px_rgba(217,70,239,0.6)] transition-all duration-300 hover:scale-105 active:scale-95 disabled:opacity-70 disabled:hover:scale-100"
              >
                <span className="relative z-10 flex items-center gap-2">
                  {loading ? "Connecting..." : "Sign In"}
                  {!loading && (
                    <svg className="w-4 h-4 sm:w-5 sm:h-5 group-hover:translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                  )}
                </span>
                <div className="absolute inset-0 rounded-full bg-gradient-to-r from-fuchsia-400 to-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity duration-300 blur-sm -z-10"></div>
              </button>
            </div>
            
          </form>

          <div className="text-purple-200/60 font-medium text-sm text-center lg:text-right w-full max-w-md mt-4">
            New here? <Link href="/register" className="text-fuchsia-300 hover:text-fuchsia-200 underline underline-offset-4 transition-colors">Start a conversation</Link>
          </div>
        </div>
      </div>
    </main>
  );
}
