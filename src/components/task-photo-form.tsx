"use client";

import { useState } from "react";
import { attachTaskPhotoAction } from "@/app/(dashboard)/tasks/actions";
import { SubmitButton } from "./submit-button";

const MAX_BYTES = 400 * 1024;

export function TaskPhotoForm({ taskId }: { taskId: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  return (
    <form action={attachTaskPhotoAction} className="mt-2 space-y-2">
      <input type="hidden" name="taskId" value={taskId} />
      <div className="flex flex-wrap items-center gap-2">
        <input
          name="photo"
          type="file"
          accept="image/*"
          required
          onChange={(event) => {
            const file = event.target.files?.[0];
            setError(null);
            if (!file) {
              setPreview(null);
              return;
            }
            if (!file.type.startsWith("image/")) {
              setError("Choose an image file.");
              setPreview(null);
              return;
            }
            if (file.size > MAX_BYTES) {
              setError("The photo is too large. Use an image under 400 KB.");
              setPreview(null);
              return;
            }
            setPreview(URL.createObjectURL(file));
          }}
          className="block w-full max-w-[240px] text-xs text-slate-600 file:mr-2 file:rounded-lg file:border-0 file:bg-slate-100 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
        />
        <SubmitButton
          pendingText="Uploading…"
          loadingMessage="Uploading photo…"
          successMessage="Photo attached."
          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Attach photo
        </SubmitButton>
      </div>

      {error && <p className="text-xs font-medium text-red-600">{error}</p>}

      {preview && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={preview}
          alt="Photo to attach"
          className="h-16 w-16 rounded-lg border border-slate-200 object-cover"
        />
      )}
    </form>
  );
}
