"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

interface CopyUrlProps {
  path: string;
  label: string;
  copied: string;
  failed: string;
}

export function CopyUrl({ path, label, copied, failed }: CopyUrlProps) {
  const [message, setMessage] = useState("");

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(new URL(path, window.location.origin).href);
      setMessage(copied);
    } catch {
      setMessage(failed);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={copyUrl}>
        <Copy aria-hidden="true" />
        {message === copied ? copied : label}
      </Button>
      <span role="status" className={message === failed ? "basis-full text-sm text-muted-foreground" : "sr-only"}>
        {message}
      </span>
    </>
  );
}
