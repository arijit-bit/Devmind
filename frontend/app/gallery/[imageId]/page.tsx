"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Download, MessageSquareText, Star, Trash2 } from "lucide-react";
import { fetchWithAuth } from "@/lib/api";
import { GalleryImage, getImageTitle } from "@/lib/gallery";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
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

export default function GalleryImagePreviewPage() {
  const params = useParams<{ imageId: string }>();
  const router = useRouter();
  const [image, setImage] = useState<GalleryImage | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchWithAuth(`/gallery/${params.imageId}`)
      .then((data: GalleryImage) => setImage(data))
      .catch((error: Error) => toast.error(error.message || "Image not found"))
      .finally(() => setLoading(false));
  }, [params.imageId]);

  const toggleStar = async () => {
    if (!image) return;
    const starred = !image.isStarred;
    setImage({ ...image, isStarred: starred });
    try {
      await fetchWithAuth(`/gallery/${image.id}/star`, {
        method: "PATCH",
        body: JSON.stringify({ starred }),
      });
      toast.success(starred ? "Added to starred images" : "Removed from starred images");
    } catch (error) {
      setImage({ ...image, isStarred: image.isStarred });
      toast.error(error instanceof Error ? error.message : "Could not update favorite");
    }
  };

  const saveImage = async () => {
    if (!image) return;
    const fileName = image.storagePath.split("/").pop() || `devmind-image-${image.id}.png`;
    try {
      const response = await fetch(image.url);
      if (!response.ok) throw new Error("Download failed");
      const objectUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      toast.success("Image saved");
    } catch {
      window.open(image.url, "_blank", "noopener,noreferrer");
    }
  };

  const deleteImage = async () => {
    if (!image || deleting) return;
    setDeleting(true);
    try {
      const { error } = await supabase.storage.from("projects").remove([image.storagePath]);
      if (error) throw error;
      await fetchWithAuth(`/gallery/${image.id}`, { method: "DELETE" });
      toast.success("Image permanently deleted");
      router.push("/gallery");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete image");
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl p-4 sm:p-8">
        <div className="mb-5 h-9 w-32 animate-pulse rounded-lg bg-muted" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="aspect-square animate-pulse rounded-2xl bg-muted lg:aspect-[4/3]" />
          <div className="h-80 animate-pulse rounded-2xl bg-muted" />
        </div>
      </div>
    );
  }

  if (!image) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center px-5 text-center">
        <h1 className="text-lg font-semibold">Image not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">It may have been deleted or does not belong to this account.</p>
        <Link href="/gallery" className="mt-5 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground">
          Back to Gallery
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-3 py-4 sm:px-6 sm:py-7 lg:px-8">
      <Link href="/gallery" className="mb-5 inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition hover:bg-muted hover:text-foreground">
        <ArrowLeft size={16} />
        Back to Gallery
      </Link>

      <div className="grid min-h-0 gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="relative flex min-h-[42vh] items-center justify-center overflow-hidden rounded-2xl border border-border bg-[radial-gradient(circle_at_center,var(--muted),var(--background))] p-2 shadow-xl shadow-black/5 sm:min-h-[58vh] sm:p-5 lg:min-h-[calc(100dvh-10rem)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.url}
            alt={getImageTitle(image)}
            className="max-h-[calc(100dvh-12rem)] max-w-full rounded-xl object-contain shadow-2xl"
          />
        </div>

        <aside className="flex flex-col rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Image preview</p>
            <h1 className="mt-2 text-lg font-semibold leading-snug">{getImageTitle(image)}</h1>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Button variant={image.isStarred ? "default" : "outline"} className="h-auto flex-col gap-1.5 py-3 text-xs" onClick={toggleStar}>
              <Star size={17} fill={image.isStarred ? "currentColor" : "none"} />
              {image.isStarred ? "Starred" : "Star"}
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-1.5 py-3 text-xs" onClick={saveImage}>
              <Download size={17} />
              Save
            </Button>
            <Button variant="outline" className="h-auto flex-col gap-1.5 py-3 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={17} />
              Delete
            </Button>
          </div>

          <div className="my-5 border-t border-border" />

          <dl className="space-y-5 text-sm">
            <div>
              <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <MessageSquareText size={14} /> Prompt
              </dt>
              <dd className="mt-2 whitespace-pre-wrap leading-relaxed text-foreground/90">
                {image.prompt || "Prompt unavailable for this older image."}
              </dd>
            </div>
            {image.caption && image.caption !== image.prompt && (
              <div>
                <dt className="text-xs font-medium text-muted-foreground">Description</dt>
                <dd className="mt-2 leading-relaxed text-foreground/90">{image.caption}</dd>
              </div>
            )}
            <div>
              <dt className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <CalendarDays size={14} /> Created
              </dt>
              <dd className="mt-2 text-foreground/90">
                {new Date(image.createdAt).toLocaleString(undefined, {
                  dateStyle: "long",
                  timeStyle: "short",
                })}
              </dd>
            </div>
          </dl>
        </aside>
      </div>

      <AlertDialog open={deleteOpen} onOpenChange={(open) => !deleting && setDeleteOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this image?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the image from Supabase Storage and your Gallery. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={deleteImage}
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
