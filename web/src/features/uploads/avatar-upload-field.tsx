"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { ApiClientError } from "@/lib/api-client";
import { isApprovedAvatarUrl } from "@/lib/avatar-url";
import {
  AVATAR_FILE_ACCEPT,
  validateAvatarFile,
} from "./avatar-file";

type AvatarUploadFieldProps = {
  id: string;
  label: string;
  value: string | null;
  uploadFile: (file: File) => Promise<string>;
  helperText?: string;
  onChange?: (url: string) => void;
  onUploadingChange?: (isUploading: boolean) => void;
  disabled?: boolean;
  previewAlt?: string;
  compact?: boolean;
};

const getUploadErrorMessage = (error: unknown) =>
  error instanceof ApiClientError
    ? error.message
    : "Unable to upload your avatar. Please try again.";

export default function AvatarUploadField({
  id,
  label,
  value,
  uploadFile,
  helperText = "JPEG, PNG, WebP, or GIF up to 2 MB.",
  onChange,
  onUploadingChange,
  disabled = false,
  previewAlt = "Uploaded avatar preview",
  compact = false,
}: AvatarUploadFieldProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";

    if (!file || isUploading || disabled) {
      return;
    }

    const validationMessage = validateAvatarFile(file);

    if (validationMessage) {
      setError(validationMessage);
      toast.error(validationMessage);
      return;
    }

    setError(null);
    setIsUploading(true);
    onUploadingChange?.(true);

    try {
      const uploadedUrl = await uploadFile(file);

      if (!isApprovedAvatarUrl(uploadedUrl)) {
        throw new ApiClientError(
          "The server returned an invalid avatar URL.",
          502,
        );
      }

      if (!isMounted.current) {
        return;
      }

      onChange?.(uploadedUrl);
      toast.success("Avatar uploaded successfully.");
    } catch (uploadError) {
      if (!isMounted.current) {
        return;
      }

      const message = getUploadErrorMessage(uploadError);
      setError(message);
      toast.error(message);
    } finally {
      if (isMounted.current) {
        setIsUploading(false);
        onUploadingChange?.(false);
      }
    }
  };

  const describedBy = [
    `${id}-help`,
    error ? `${id}-error` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const approvedPreviewUrl = isApprovedAvatarUrl(value) ? value : null;

  return (
    <div className={compact ? "min-w-0" : "space-y-3"}>
      <div
        className={
          compact
            ? "flex items-center gap-3"
            : "flex flex-col gap-4 sm:flex-row sm:items-start"
        }
      >
        <div
          className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-50 text-center font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 ${
            compact ? "h-12 w-12 text-[9px]" : "h-20 w-20 text-[11px]"
          }`}
        >
          {approvedPreviewUrl ? (
            <Image
              alt={previewAlt}
              className="h-full w-full object-cover"
              height={compact ? 48 : 80}
              referrerPolicy="no-referrer"
              src={approvedPreviewUrl}
              unoptimized
              width={compact ? 48 : 80}
            />
          ) : (
            <span aria-hidden="true">No photo</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <label
            className={`text-sm font-medium text-slate-800 dark:text-slate-200 ${
              compact ? "block" : ""
            }`}
            htmlFor={id}
          >
            {label}
          </label>
          <input
            accept={AVATAR_FILE_ACCEPT}
            aria-busy={isUploading || undefined}
            aria-describedby={describedBy}
            aria-invalid={Boolean(error)}
            className={`block w-full min-w-0 cursor-pointer rounded-lg border border-slate-300 bg-white text-sm text-slate-700 shadow-sm file:mr-3 file:cursor-pointer file:border-0 file:border-r file:border-slate-200 file:bg-slate-50 file:px-3 file:text-sm file:font-medium file:text-[#142B4A] hover:file:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E84D5B] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:file:border-slate-700 dark:file:bg-slate-900 dark:file:text-slate-100 dark:hover:file:bg-slate-800 dark:focus-visible:ring-offset-slate-950 ${
              compact
                ? "mt-1 h-11 file:h-11 lg:h-10 lg:file:h-10"
                : "mt-2 min-h-11 file:min-h-11"
            }`}
            disabled={disabled || isUploading}
            id={id}
            name="avatar"
            onChange={handleFileChange}
            type="file"
          />
          <p
            className={`text-xs text-slate-500 dark:text-slate-400 ${
              compact ? "mt-1" : "mt-1.5"
            }`}
            id={`${id}-help`}
          >
            {helperText}
          </p>

          {isUploading ? (
            <p
              aria-live="polite"
              className="mt-2 flex items-center gap-2 text-xs font-medium text-[#142B4A] dark:text-slate-200"
              role="status"
            >
              <span
                aria-hidden="true"
                className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#142B4A]/25 border-t-[#142B4A] dark:border-slate-100/25 dark:border-t-slate-100"
              />
              Uploading avatar…
            </p>
          ) : null}

          {error ? (
            <p
              className="mt-1.5 text-xs text-rose-700 dark:text-rose-300"
              id={`${id}-error`}
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
