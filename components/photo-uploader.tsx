"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, Upload } from "lucide-react";

export interface DraftPhoto {
  id: string;
  dataUrl: string;
  thumb: string;
  alt: string;
  name: string;
}

const MAX_PHOTOS = 4;
const FULL_TARGET = 140_000;
const THUMB_TARGET = 22_000;

async function decodeImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      /* fall through to the image element */
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("The image could not be decoded."));
      element.src = url;
    });
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function render(
  file: File,
  maxEdge: number,
  quality: number,
): Promise<string> {
  const decoded = await decodeImage(file);
  try {
    const scale = Math.min(1, maxEdge / Math.max(decoded.width, decoded.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot resize images.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    decoded.close();
  }
}

async function compress(
  file: File,
  maxEdge: number,
  quality: number,
  target: number,
): Promise<string> {
  let edge = maxEdge;
  let nextQuality = quality;
  let result = "";
  for (let attempt = 0; attempt < 5; attempt++) {
    result = await render(file, edge, nextQuality);
    if (result.length <= target) return result;
    if (result.length > target * 1.8) edge = Math.round(edge * 0.8);
    nextQuality = Math.max(0.52, nextQuality - 0.07);
  }
  if (result.length > target * 2.2) {
    throw new Error("That photo is still too large after resizing.");
  }
  return result;
}

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function PhotoUploader({
  photos,
  onChange,
}: {
  photos: DraftPhoto[];
  onChange: (photos: DraftPhoto[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addFiles(files: FileList | File[]) {
    const incoming = Array.from(files);
    if (!incoming.length) return;
    if (photos.length >= MAX_PHOTOS) {
      setError(`You can add up to ${MAX_PHOTOS} photos.`);
      return;
    }

    const slots = MAX_PHOTOS - photos.length;
    const accepted = incoming
      .filter((file) => file.type.startsWith("image/"))
      .slice(0, slots);
    if (!accepted.length) {
      setError("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (incoming.length > slots) {
      setError(
        `Only ${slots} more photo${slots === 1 ? "" : "s"} can be added.`,
      );
    } else {
      setError(null);
    }

    setBusy(true);
    const next = [...photos];
    try {
      for (const file of accepted) {
        if (file.size > 20 * 1024 * 1024) {
          setError(`${file.name} is larger than 20 MB.`);
          continue;
        }
        try {
          const [dataUrl, thumb] = await Promise.all([
            compress(file, 1400, 0.78, FULL_TARGET),
            compress(file, 360, 0.66, THUMB_TARGET),
          ]);
          next.push({
            id: newId(),
            dataUrl,
            thumb,
            alt: "",
            name: file.name.replace(/\.[a-z0-9]+$/i, "").slice(0, 80),
          });
          onChange([...next]);
        } catch (caught) {
          setError(
            caught instanceof Error
              ? `${file.name}: ${caught.message}`
              : `${file.name} could not be processed.`,
          );
        }
      }
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function update(id: string, alt: string) {
    onChange(
      photos.map((photo) => (photo.id === id ? { ...photo, alt } : photo)),
    );
  }

  function remove(id: string) {
    onChange(photos.filter((photo) => photo.id !== id));
    setError(null);
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void addFiles(event.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-[10px] border border-dashed px-6 py-8 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40 ${
          dragging
            ? "border-ember/60 bg-ember/[0.05]"
            : "border-white/[0.14] bg-[#0B0B0D] hover:border-white/[0.24] hover:bg-[#0D0D10]"
        } ${photos.length >= MAX_PHOTOS ? "pointer-events-none opacity-50" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            if (event.target.files) void addFiles(event.target.files);
          }}
        />
        <span className="grid h-10 w-10 place-items-center rounded-full border border-white/[0.1] bg-[#151518]">
          {busy ? (
            <Loader2 className="h-4 w-4 animate-spin text-ember" aria-hidden />
          ) : (
            <Upload className="h-4 w-4 text-ember" aria-hidden />
          )}
        </span>
        <p className="mt-3 text-[12.5px] font-medium text-[#FAFAFA]">
          {busy
            ? "Resizing in this tab…"
            : photos.length
              ? "Add another photo"
              : "Drop photos here, or choose files"}
        </p>
        <p className="mt-1 max-w-[42ch] text-[11px] leading-relaxed text-[#71717A]">
          The storefront, the work, the room, or the people. Up to {MAX_PHOTOS};
          resized in your browser before anything is sent.
        </p>
        <span className="mt-3 inline-flex items-center gap-1 text-[10.5px] text-[#52525B]">
          <ImagePlus className="h-3 w-3" aria-hidden />
          JPEG, PNG or WebP · {photos.length}/{MAX_PHOTOS}
        </span>
      </div>

      {error ? (
        <p role="alert" className="mt-2 text-[11px] text-[#FCA5A5]">
          {error}
        </p>
      ) : null}

      {photos.length ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {photos.map((photo, index) => (
            <li
              key={photo.id}
              className="overflow-hidden rounded-[9px] border border-white/[0.09] bg-[#0D0D0F]"
            >
              <div className="relative aspect-[4/3] bg-[#08080A]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photo.thumb}
                  alt={photo.alt || `Owner photo ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => remove(photo.id)}
                  aria-label={`Remove ${photo.name || `photo ${index + 1}`}`}
                  className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-[6px] border border-white/[0.12] bg-[#09090B]/85 text-[#D4D4D8] transition-colors hover:border-[#F87171]/40 hover:text-[#FCA5A5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ember/40"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </button>
                <span className="absolute left-2 top-2 rounded-[5px] border border-white/[0.12] bg-[#09090B]/85 px-1.5 py-0.5 font-mono text-[9px] text-[#A1A1AA]">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <label className="block px-3 py-2.5">
                <span className="text-[10px] font-medium text-[#A1A1AA]">
                  What is in this photo?{" "}
                  <span className="font-normal text-[#52525B]">optional</span>
                </span>
                <input
                  value={photo.alt}
                  onChange={(event) => update(photo.id, event.target.value)}
                  maxLength={140}
                  placeholder="Counter at the shop, maple creemees, the crew…"
                  className="input-box mt-1.5 h-8 px-2.5 text-[11.5px]"
                />
                <span className="mt-1 block text-[9.5px] text-[#52525B]">
                  Used as alt text and to place the photo. No stock images.
                </span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
