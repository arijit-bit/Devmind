"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ImageIcon, Search, Sparkles, Star } from "lucide-react";
import { ImageIcon, Search, Sparkles, Star, Trash2 } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import { GalleryImage, getImageTitle, groupGalleryImages } from "@/lib/gallery";
import { supabase } from "@/lib/supabase";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import styles from "./gallery.module.css";

type GalleryFilter = "all" | "starred";

export default function GalleryPage() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<GalleryFilter>("all");
  const [imageToDelete, setImageToDelete] = useState<GalleryImage | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchWithAuth("/gallery")
      .then((data: GalleryImage[]) => setImages(data))
      .catch((error: Error) => toast.error(error.message || "Could not load Gallery"))
      .finally(() => setLoading(false));
  }, []);

  const visibleImages = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return images.filter((image) => {
      if (filter === "starred" && !image.isStarred) return false;
      if (!normalizedQuery) return true;
      return `${image.prompt} ${image.caption}`.toLowerCase().includes(normalizedQuery);
    });
  }, [filter, images, query]);

  const groups = useMemo(() => groupGalleryImages(visibleImages), [visibleImages]);

  const toggleStar = async (image: GalleryImage) => {
    const starred = !image.isStarred;
    setImages((current) => current.map((item) => (
      item.id === image.id ? { ...item, isStarred: starred } : item
    )));

    try {
      await fetchWithAuth(`/gallery/${image.id}/star`, {
        method: "PATCH",
        body: JSON.stringify({ starred }),
      });
    } catch (error) {
      setImages((current) => current.map((item) => (
        item.id === image.id ? { ...item, isStarred: image.isStarred } : item
      )));
      toast.error(error instanceof Error ? error.message : "Could not update favorite");
    }
  };

  const confirmDelete = async () => {
    if (!imageToDelete || deleting) return;
    setDeleting(true);
    const target = imageToDelete;
    try {
      if (target.storagePath) {
        const { error } = await supabase.storage.from("projects").remove([target.storagePath]);
        if (error) {
          console.warn("Storage removal warning:", error);
        }
      }
      await fetchWithAuth(`/gallery/${target.id}`, { method: "DELETE" });
      setImages((current) => current.filter((item) => item.id !== target.id));
      toast.success("Image permanently deleted");
      setImageToDelete(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete image");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1600px] px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mb-7 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-primary">
            <Sparkles size={13} />
            Your creations
          </div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Image Gallery</h1>
          <p className="mt-2 max-w-xl text-sm text-muted-foreground">
            Browse every image you generated in DevMind, from newest to oldest.
          </p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
          <div className="relative min-w-0 sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={15} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search prompts"
              aria-label="Search image prompts"
              className="h-10 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm outline-none transition focus:border-primary/60 focus:ring-2 focus:ring-primary/15"
            />
          </div>
          <div className="grid grid-cols-2 rounded-lg border border-border bg-card p-1">
            {(["all", "starred"] as GalleryFilter[]).map((value) => (
              <button
                key={value}
                onClick={() => setFilter(value)}
                className={`rounded-md px-4 py-1.5 text-xs font-medium capitalize transition ${
                  filter === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {value}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className={styles.galleryGrid} aria-label="Loading images">
          {Array.from({ length: 10 }, (_, index) => (
            <div key={index} className="aspect-square animate-pulse rounded-xl bg-muted" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <div className="flex min-h-[48vh] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/30 px-6 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            {filter === "starred" ? <Star size={24} /> : <ImageIcon size={24} />}
          </div>
          <h2 className="text-base font-semibold">
            {filter === "starred" ? "No starred images yet" : query ? "No matching images" : "Your gallery is ready"}
          </h2>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {filter === "starred"
              ? "Hover over an image and select the star to keep your favorites together."
              : query
                ? "Try a different prompt or clear the search."
                : "Generate an image in Chat and it will appear here automatically."}
          </p>
          {!query && filter === "all" && (
            <Link href="/chat" className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
              Create an image
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-10">
          {groups.map((group) => (
            <section key={group.key} aria-labelledby={`gallery-group-${group.key}`}>
              <div className="mb-4 flex items-center gap-3">
                <h2 id={`gallery-group-${group.key}`} className="text-sm font-semibold sm:text-base">
                  {group.label}
                </h2>
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {group.images.length}
                </span>
                <div className="h-px flex-1 bg-border/70" />
              </div>

              <div className={styles.galleryGrid}>
                {group.images.map((image) => (
                  <article key={image.id} className="group relative min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lg">
                    <Link href={`/gallery/${image.id}`} className="block" aria-label={`Preview ${getImageTitle(image)}`}>
                      <div className="relative aspect-square overflow-hidden bg-muted">
                        {/* Supabase public object URLs are dynamic, so a native image avoids hostname allow-listing. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={image.url}
                          alt={getImageTitle(image)}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.035]"
                        />
                        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 to-transparent opacity-80" />
                        <div className="absolute inset-x-0 bottom-0 p-3 text-white">
                          <p className="line-clamp-2 text-xs font-medium leading-relaxed sm:text-sm">
                            {getImageTitle(image)}
                          </p>
                        </div>
                      </div>
                    </Link>

                    <button
                      type="button"
                      aria-label={image.isStarred ? "Remove from starred images" : "Mark image as starred"}
                      title={image.isStarred ? "Unstar" : "Star"}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        toggleStar(image);
                      }}
                      className={`absolute left-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:bg-black/65 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-white/70 sm:opacity-0 sm:group-hover:opacity-100 ${
                        image.isStarred ? "opacity-100 text-amber-300" : ""
                      className={`absolute left-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:bg-black/65 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-white/70 opacity-100 ${styles.cardActionBtn} ${
                        image.isStarred ? "text-amber-300 sm:opacity-100" : "sm:opacity-0 sm:group-hover:opacity-100"
                      }`}
                    >
                      <Star size={17} fill={image.isStarred ? "currentColor" : "none"} />
                    </button>

                    <button
                      type="button"
                      aria-label="Delete image"
                      title="Delete image"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setImageToDelete(image);
                      }}
                      className={`absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-lg backdrop-blur-md transition hover:scale-105 hover:border-destructive/60 hover:bg-destructive hover:text-white focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-destructive/70 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 ${styles.cardActionBtn}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <AlertDialog open={!!imageToDelete} onOpenChange={(open) => !deleting && !open && setImageToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this image?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the image from Supabase Storage and your Gallery. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {imageToDelete && (
            <div className="my-2 flex items-center gap-3 rounded-lg border border-border bg-muted/40 p-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageToDelete.url}
                alt={getImageTitle(imageToDelete)}
                className="h-12 w-12 rounded-md object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-foreground">
                  {getImageTitle(imageToDelete)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {new Date(imageToDelete.createdAt).toLocaleDateString(undefined, {
                    dateStyle: "medium",
                  })}
                </p>
              </div>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Deleting…" : "Delete permanently"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
