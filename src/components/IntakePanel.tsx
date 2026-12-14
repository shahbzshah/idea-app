"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { downscaleImage, sampleVideo } from "@/lib/intake/media";

/**
 * "Start from something you found" — one composer (ChatGPT/Claude-style):
 * a single rounded box with mode chips (upload / link / typed idea), an
 * attach (+) button, drag-and-drop for media, and a circular send button.
 * Every door ends in the same place: a confirmed topic draft on the intake
 * job page, then the existing research engine.
 *
 * Upload door: the file is processed in the browser first (image
 * downscale, video frame sampling) — the full video never leaves the
 * phone, and there is no server video processing.
 */
export default function IntakePanel() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [door, setDoor] = useState<"upload" | "link" | "idea">("upload");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);

  // Upload door
  const [fileName, setFileName] = useState("");
  const [oneLiner, setOneLiner] = useState("");
  // Link door
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  // Typed door
  const [name, setName] = useState("");
  const [whatItDoes, setWhatItDoes] = useState("");
  const [audience, setAudience] = useState("");

  async function postIntake(body: Record<string, unknown>): Promise<string> {
    const res = await fetch("/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
    return data.job.id as string;
  }

  async function runUpload() {
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Pick a video or image first.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      if (file.type.startsWith("video/")) {
        setProgress("Reading frames from your video…");
        const sampled = await sampleVideo(file, (kept) =>
          setProgress(`Reading frames from your video… ${kept} kept`)
        );
        setProgress("Understanding what it shows…");
        const id = await postIntake({
          type: "upload",
          kind: "video",
          contactSheet: sampled.contactSheet,
          images: sampled.frames,
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          oneLiner: oneLiner.trim() || undefined,
        });
        router.push(`/intake/${id}`);
      } else if (file.type.startsWith("image/")) {
        setProgress("Preparing your image…");
        const image = await downscaleImage(file);
        setProgress("Understanding what it shows…");
        const id = await postIntake({
          type: "upload",
          kind: "image",
          images: [image],
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          oneLiner: oneLiner.trim() || undefined,
        });
        router.push(`/intake/${id}`);
      } else {
        throw new Error(
          "That file type isn't supported — use a JPG, PNG, or WebP image, or an MP4, WebM, or MOV video."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed. Try again.");
      setBusy(false);
      setProgress("");
    }
  }

  async function runLink() {
    if (!url.trim()) {
      setError("Paste a link first.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const id = await postIntake({
        type: "link",
        url: url.trim(),
        caption: caption.trim() || undefined,
      });
      router.push(`/intake/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Link import failed. Try again.");
      setBusy(false);
    }
  }

  async function runIdea() {
    if (!name.trim()) {
      setError("Give the idea a name first.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const id = await postIntake({
        type: "own-idea",
        name: name.trim(),
        whatItDoes: whatItDoes.trim() || undefined,
        audience: audience.trim() || undefined,
      });
      router.push(`/intake/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that idea. Try again.");
      setBusy(false);
    }
  }

  function submit() {
    if (busy) return;
    if (door === "upload") void runUpload();
    else if (door === "link") void runLink();
    else void runIdea();
  }

  function onEnter(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  }

  function clearFile() {
    if (fileRef.current) fileRef.current.value = "";
    setFileName("");
  }

  function onDrop(e: React.DragEvent) {
    if (door !== "upload") return;
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f && fileRef.current) {
      try {
        const dt = new DataTransfer();
        dt.items.add(f);
        fileRef.current.files = dt.files;
        setFileName(f.name);
      } catch {
        /* the picker still works */
      }
    }
  }

  const sendLabel =
    door === "upload"
      ? "Upload and understand"
      : door === "link"
        ? "Import link"
        : "Continue to research";
  const canSubmit =
    !busy &&
    (door === "upload"
      ? !!fileName
      : door === "link"
        ? url.trim().length > 0
        : name.trim().length > 0);
  const hint =
    door === "upload"
      ? "Video max 100 MB and 10 minutes — frames are pulled out on your phone, the full video is never uploaded. Image max 15 MB."
      : door === "link"
        ? "YouTube, Play Store, article, or Product Hunt links work best."
        : "Nothing is researched until you confirm the topic.";

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
      active
        ? "bg-primary text-primary-foreground"
        : "text-muted-foreground hover:text-foreground"
    }`;

  const fieldCls =
    "w-full bg-transparent text-[15px] text-foreground outline-none placeholder:text-muted-foreground";

  return (
    <section aria-label="Start from something you found" className="flex flex-col gap-2">
      <h2 className="sr-only">Start from something you found</h2>
      <div
        onDragOver={(e) => {
          if (door === "upload") {
            e.preventDefault();
            setDragging(true);
          }
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`rounded-[24px] border bg-card-elevated p-3 shadow-sm transition-colors sm:p-4 ${
          dragging && door === "upload" ? "border-primary" : "border-border"
        }`}
      >
        {/* Mode selector — one segmented control */}
        <div className="mb-2 grid grid-cols-3 rounded-full border border-border bg-muted p-1" role="group" aria-label="Intake type">
          <button type="button" aria-pressed={door === "upload"} className={chip(door === "upload")} onClick={() => setDoor("upload")}>
            Upload media
          </button>
          <button type="button" aria-pressed={door === "link"} className={chip(door === "link")} onClick={() => setDoor("link")}>
            Paste a link
          </button>
          <button type="button" aria-pressed={door === "idea"} className={chip(door === "idea")} onClick={() => setDoor("idea")}>
            Type an idea
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          aria-label="Upload a file to research"
          accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? "")}
          className="sr-only"
        />

        {door === "upload" && (
          <div className="flex flex-col gap-2 px-1 py-1.5">
            {fileName ? (
              <span className="inline-flex max-w-full items-center gap-2 self-start rounded-full border border-border bg-muted py-1.5 pl-3 pr-1.5 text-sm text-foreground">
                <span className="material-symbols text-[16px] text-primary" aria-hidden>attach_file</span>
                <span className="max-w-[260px] truncate">{fileName}</span>
                <button
                  type="button"
                  onClick={clearFile}
                  aria-label="Remove file"
                  className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
                >
                  <span aria-hidden className="material-symbols text-[14px] leading-none">close</span>
                </button>
              </span>
            ) : (
              <p className="text-[15px] text-muted-foreground">
                Drag a clip or screenshot here, or tap{" "}
                <span aria-hidden className="material-symbols align-text-bottom text-[16px]">add</span>{" "}
                below to attach — JPG, PNG, WebP, MP4, WebM, or MOV.
              </p>
            )}
            <input
              aria-label="One line about it (optional)"
              value={oneLiner}
              onChange={(e) => setOneLiner(e.target.value)}
              onKeyDown={onEnter}
              placeholder="One line about it (optional — helps if the clip has no title)"
              className={fieldCls}
            />
          </div>
        )}

        {door === "link" && (
          <div className="flex flex-col gap-1 px-1 py-1.5">
            <input
              aria-label="Link"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={onEnter}
              placeholder="Paste a link — YouTube, Play Store, an article…"
              inputMode="url"
              className={fieldCls}
            />
            <textarea
              aria-label="Caption"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Caption text (needed for Facebook / Instagram links)"
              rows={2}
              className={`${fieldCls} resize-none text-sm`}
            />
          </div>
        )}

        {door === "idea" && (
          <div className="flex flex-col px-1 py-1.5">
            <input
              aria-label="Idea title"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={onEnter}
              placeholder="Idea name"
              className={fieldCls}
            />
            <div className="mt-2 grid grid-cols-1 gap-2 border-t border-border pt-2 sm:grid-cols-2">
              <div>
                <input
                  aria-label="What it does"
                  value={whatItDoes}
                  onChange={(e) => setWhatItDoes(e.target.value)}
                  onKeyDown={onEnter}
                  placeholder="What does it do? (optional)"
                  className={`${fieldCls} text-sm`}
                />
              </div>
              <div>
                <input
                  aria-label="Target audience"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  onKeyDown={onEnter}
                  placeholder="Who is it for? (optional)"
                  className={`${fieldCls} text-sm`}
                />
              </div>
            </div>
          </div>
        )}

        {/* Bottom row: attach (+), status/hint, send */}
        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDoor("upload");
              fileRef.current?.click();
            }}
            aria-label="Attach a video or image"
            title="Attach media"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary"
          >
            <span aria-hidden className="material-symbols text-[20px] leading-none">add</span>
          </button>
          {/* Wraps to two lines instead of truncating: cutting a privacy
              statement mid-sentence ("never uploaded. Imag…") reads as a bug. */}
          <p className="line-clamp-2 min-w-0 flex-1 text-xs leading-relaxed text-muted-foreground" role="status">
            {busy ? progress || "Working…" : hint}
          </p>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            aria-label={sendLabel}
            title={sendLabel}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:opacity-35"
          >
            <span aria-hidden className="material-symbols text-[20px] leading-none">
              {busy ? "hourglass_top" : "arrow_upward"}
            </span>
          </button>
        </div>
      </div>

      <p className="px-1 text-xs leading-relaxed text-muted-foreground">
        A clip, a screenshot, a link, or just your own idea — the research engine
        takes it from there. Nothing is researched until you confirm the topic.
      </p>

      {error && (
        <p
          role="alert"
          className="rounded-md border border-score-low/30 bg-score-low/10 px-3 py-2 text-sm leading-relaxed text-score-low"
        >
          {error}
        </p>
      )}
    </section>
  );
}
