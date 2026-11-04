import { useCallback, useEffect, useRef, useState } from "react";
import { ImageIcon, Pencil, Trash2, Upload } from "lucide-react";
import { Badge, Button, ConfirmDialog, cx, useToast } from "../ui";
import { ImageCropper, type AspectOption } from "./ImageCropper";
import { fetchImageAsFile, removeImageByUrl } from "../../lib/imageStorage";
import { errorMessage } from "../../lib/adminData";

/* ------------------------------------------------------------------ *
 * useImageDraft - holds an image change IN MEMORY until the page's own
 * Save button is pressed.
 *
 *   pick()    -> user cropped a new image (nothing uploaded yet)
 *   remove()  -> user deleted the image (nothing deleted yet)
 *   commit()  -> upload the new blob (if any) and return the URL to store.
 *                Call `finish()` ONLY after the database row has been saved:
 *                it then deletes the old file from Storage.
 *
 * That order means a failed save can never leave a row pointing at a
 * deleted file, and an abandoned edit never replaces a live image.
 * ------------------------------------------------------------------ */
export function useImageDraft(initialUrl?: string | null) {
  const [original, setOriginal] = useState(initialUrl ?? "");
  const [preview, setPreview] = useState(initialUrl ?? "");
  const [blob, setBlob] = useState<Blob | null>(null);
  const [removed, setRemoved] = useState(false);
  const objectUrl = useRef<string | null>(null);

  const revoke = useCallback(() => {
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
  }, []);
  useEffect(() => revoke, [revoke]);

  /** Reset to a saved URL (after loading from, or saving to, the database). */
  const load = useCallback(
    (url?: string | null) => {
      revoke();
      setOriginal(url ?? "");
      setPreview(url ?? "");
      setBlob(null);
      setRemoved(false);
    },
    [revoke]
  );

  const pick = useCallback(
    (b: Blob) => {
      revoke();
      const url = URL.createObjectURL(b);
      objectUrl.current = url;
      setBlob(b);
      setPreview(url);
      setRemoved(false);
    },
    [revoke]
  );

  const remove = useCallback(() => {
    revoke();
    setBlob(null);
    setPreview("");
    setRemoved(true);
  }, [revoke]);

  const discard = useCallback(() => load(original), [load, original]);

  const dirty = !!blob || removed;

  const commit = useCallback(
    async (upload: (b: Blob) => Promise<string>) => {
      let url = original;
      if (blob) url = await upload(blob);
      else if (removed) url = "";
      return {
        url,
        finish: async () => {
          if (original && original !== url) await removeImageByUrl(original);
          load(url);
        },
        /** Use if the DB save fails AFTER a new file was uploaded: removes that orphan. */
        abandonUpload: async () => {
          if (blob && url && url !== original) await removeImageByUrl(url);
        },
      };
    },
    [original, blob, removed, load]
  );

  return { original, preview, dirty, blob, removed, load, pick, remove, discard, commit };
}

/* ------------------------------------------------------------------ *
 * ImageField - Upload / Edit / Delete / Preview / Crop in one control.
 * ------------------------------------------------------------------ */

interface ImageFieldProps {
  label: string;
  /** What to display right now (saved URL, or a pending object URL). */
  value: string;
  onPick: (blob: Blob) => void;
  onRemove: () => void;
  /** Initial crop ratio (width/height). `null` = keep original proportions. */
  aspect?: number | null;
  aspectOptions?: AspectOption[];
  outputType?: "auto" | "png" | "jpeg";
  maxSize?: number;
  /** Shows an "Unsaved change" badge. */
  pending?: boolean;
  hint?: string;
  disabled?: boolean;
  allowDelete?: boolean;
  deleteMessage?: string;
  /** How the preview is fitted. "contain" never crops (QR codes, logos). */
  fit?: "cover" | "contain";
  className?: string;
}

const MAX_BYTES = 10 * 1024 * 1024;

export function ImageField({
  label,
  value,
  onPick,
  onRemove,
  aspect = 1,
  aspectOptions,
  outputType = "auto",
  maxSize,
  pending,
  hint,
  disabled,
  allowDelete = true,
  deleteMessage = "The image will be removed when you save. You can upload a new one at any time.",
  fit = "cover",
  className,
}: ImageFieldProps) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [broken, setBroken] = useState(false);

  useEffect(() => setBroken(false), [value]);

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file (JPG, PNG or WebP).");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("That image is larger than 10 MB. Choose a smaller file.");
      return;
    }
    setCropFile(file);
  }

  async function editCurrent() {
    if (!value) return;
    setLoadingEdit(true);
    try {
      setCropFile(await fetchImageAsFile(value));
    } catch (err) {
      toast.error(errorMessage(err, "The current image could not be opened for editing."));
    } finally {
      setLoadingEdit(false);
    }
  }

  const wide = aspect !== null && aspect >= 1.3;
  const hasImage = !!value && !broken;

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="text-sm font-medium text-gray-700">{label}</span>
        {pending && <Badge tone="amber">Unsaved change</Badge>}
      </div>

      <div className="flex flex-col sm:flex-row gap-4 items-start">
        <div
          className={cx(
            "relative rounded-lg border border-gray-200 bg-gray-50 overflow-hidden flex items-center justify-center flex-shrink-0",
            wide ? "w-full sm:w-72" : "w-40"
          )}
          style={aspect ? { aspectRatio: String(aspect) } : { minHeight: 120 }}
        >
          {hasImage ? (
            <img
              src={value}
              alt={`${label} preview`}
              onError={() => setBroken(true)}
              className={cx("w-full h-full", fit === "contain" ? "object-contain" : "object-cover")}
            />
          ) : (
            <div className="flex flex-col items-center gap-1 text-gray-400 text-xs px-2 text-center">
              <ImageIcon size={26} />
              {value && broken ? "Image can’t be loaded" : "No image"}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" icon={Upload} onClick={() => inputRef.current?.click()} disabled={disabled}>
            {value ? "Replace" : "Upload"}
          </Button>
          {value && (
            <Button variant="primary" size="sm" icon={Pencil} onClick={editCurrent} loading={loadingEdit} disabled={disabled || broken}>
              Edit
            </Button>
          )}
          {value && allowDelete && (
            <Button variant="danger" size="sm" icon={Trash2} onClick={() => setConfirmDelete(true)} disabled={disabled}>
              Delete
            </Button>
          )}
          <input ref={inputRef} type="file" accept="image/*" hidden onChange={onFile} />
          {hint && <p className="basis-full text-xs text-gray-500">{hint}</p>}
        </div>
      </div>

      {cropFile && (
        <ImageCropper
          file={cropFile}
          title={`Crop: ${label}`}
          aspectRatio={aspect}
          aspectOptions={aspectOptions}
          outputType={outputType}
          maxSize={maxSize}
          onCancel={() => setCropFile(null)}
          onSave={(blob) => {
            setCropFile(null);
            onPick(blob);
          }}
        />
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this image?"
        message={deleteMessage}
        confirmLabel="Delete image"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          onRemove();
        }}
      />
    </div>
  );
}
