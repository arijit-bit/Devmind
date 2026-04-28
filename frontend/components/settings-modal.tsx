"use client";

import { useState, useEffect } from "react";
import { useTheme } from "next-themes";
import { fetchWithAuth } from "@/lib/api";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings, Moon, Sun, Laptop } from "lucide-react";

export function SettingsModal({ user, onUpdateUser }: { user: any; onUpdateUser: (u: any) => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Update local state when modal opens or user prop changes
  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user, open]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    
    if (name === user?.name) {
      setOpen(false);
      return;
    }

    setLoading(true);
    try {
      const response = await fetchWithAuth("/auth/user", {
        method: "PUT",
        body: JSON.stringify({ name: name.trim() }),
      });
      
      if (response.user) {
        // Update local storage
        localStorage.setItem("user", JSON.stringify(response.user));
        // Notify parent layout
        onUpdateUser(response.user);
        toast.success("Profile updated successfully");
        setOpen(false);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" title="Settings">
          <Settings size={15} className="text-muted-foreground" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px] font-sans">
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Manage your profile and application preferences.
          </DialogDescription>
        </DialogHeader>
        
        <div className="grid gap-6 py-4">
          <div className="space-y-4">
            <h4 className="text-sm font-medium leading-none">Appearance</h4>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={mounted && theme === "light" ? "default" : "outline"}
                className="w-full justify-start gap-2"
                onClick={() => setTheme("light")}
              >
                <Sun size={14} /> Light
              </Button>
              <Button
                type="button"
                variant={mounted && theme === "dark" ? "default" : "outline"}
                className="w-full justify-start gap-2"
                onClick={() => setTheme("dark")}
              >
                <Moon size={14} /> Dark
              </Button>
              <Button
                type="button"
                variant={mounted && theme === "system" ? "default" : "outline"}
                className="w-full justify-start gap-2"
                onClick={() => setTheme("system")}
              >
                <Laptop size={14} /> System
              </Button>
            </div>
          </div>
          
          <div className="space-y-4">
            <h4 className="text-sm font-medium leading-none">Profile</h4>
            <form onSubmit={handleSave} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="name">Display Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  disabled={loading}
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Saving..." : "Save Changes"}
              </Button>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
