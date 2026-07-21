export type GalleryImage = {
  id: string;
  chatId: string;
  storagePath: string;
  url: string;
  prompt: string;
  caption: string;
  isStarred: boolean;
  createdAt: string;
};

export type GalleryGroup = {
  key: string;
  label: string;
  images: GalleryImage[];
};

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

export function groupGalleryImages(images: GalleryImage[], now = new Date()): GalleryGroup[] {
  const sorted = [...images].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const today = startOfDay(now);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const weekBoundary = new Date(today);
  weekBoundary.setDate(weekBoundary.getDate() - 7);

  const groups = new Map<string, GalleryGroup>();
  for (const image of sorted) {
    const createdAt = new Date(image.createdAt);
    const imageDay = startOfDay(createdAt);
    let key: string;
    let label: string;

    if (imageDay.getTime() === today.getTime()) {
      key = "today";
      label = "Today";
    } else if (imageDay.getTime() === yesterday.getTime()) {
      key = "yesterday";
      label = "Yesterday";
    } else if (imageDay > weekBoundary) {
      key = "last-week";
      label = "Last week";
    } else {
      key = createdAt.toISOString().slice(0, 10);
      label = createdAt.toLocaleDateString(undefined, {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }

    const existing = groups.get(key);
    if (existing) existing.images.push(image);
    else groups.set(key, { key, label, images: [image] });
  }

  return [...groups.values()];
}

export function getImageTitle(image: GalleryImage) {
  return image.prompt || image.caption || "Generated image";
}
