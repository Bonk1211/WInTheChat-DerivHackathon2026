"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Upload, X, User } from "lucide-react";

const STORAGE_KEY = "winthechat-avatar-image";

interface Props {
  avatarImage: string | null;
  onAvatarChange: (base64: string | null) => void;
}

export default function AvatarDropper({ avatarImage, onAvatarChange }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load from localStorage on mount
  useEffect(() => {
    if (!avatarImage) {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) onAvatarChange(stored);
    }
  }, []);

  const processFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) return;
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result as string;
        localStorage.setItem(STORAGE_KEY, base64);
        onAvatarChange(base64);
      };
      reader.readAsDataURL(file);
    },
    [onAvatarChange]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleClick = () => fileInputRef.current?.click();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    // Reset so the same file can be re-selected
    e.target.value = "";
  };

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    localStorage.removeItem(STORAGE_KEY);
    onAvatarChange(null);
  };

  if (avatarImage) {
    return (
      <div className="flex items-center gap-4">
        <div className="relative group">
          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[var(--primary)] shadow-[0_0_16px_rgba(255,68,79,0.3)]">
            <img
              src={avatarImage}
              alt="Avatar"
              className="w-full h-full object-cover"
            />
          </div>
          <button
            onClick={handleRemove}
            className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[var(--background-tertiary)] border border-[var(--card-border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)] hover:border-[var(--danger)] transition-all opacity-0 group-hover:opacity-100"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-bold text-[var(--foreground)]">
            Avatar uploaded
          </span>
          <button
            onClick={handleClick}
            className="text-xs text-[var(--primary)] hover:underline text-left"
          >
            Change image
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleFileChange}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onClick={handleClick}
      className={`flex flex-col items-center justify-center gap-3 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-all duration-200 ${
        isDragging
          ? "border-[var(--primary)] bg-[var(--primary)]/10"
          : "border-[var(--card-border)] bg-[var(--background)] hover:border-[var(--primary)]/50 hover:bg-[var(--background-tertiary)]"
      }`}
    >
      <div className="w-14 h-14 rounded-full bg-[var(--background-tertiary)] border border-[var(--card-border)] flex items-center justify-center">
        {isDragging ? (
          <Upload className="w-6 h-6 text-[var(--primary)]" />
        ) : (
          <User className="w-6 h-6 text-[var(--text-muted)]" />
        )}
      </div>
      <div className="text-center">
        <p className="text-sm font-bold text-[var(--text-secondary)]">
          {isDragging ? "Drop your image here" : "Upload your face"}
        </p>
        <p className="text-xs text-[var(--text-muted)] mt-1">
          PNG, JPG, or WebP
        </p>
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}

export { STORAGE_KEY as AVATAR_STORAGE_KEY };
