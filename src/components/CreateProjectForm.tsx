"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client-api";
import { useToast } from "./Toast";
import { btnCls, inputCls } from "./ui";
export default function CreateProjectForm() {
  const router = useRouter(); const toast = useToast(); const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget; const name = String(new FormData(form).get("name") ?? "").trim();
    if (!name) return;
    setBusy(true);
    try { const p = await api<{ id: string }>("/api/projects", { method: "POST", body: JSON.stringify({ name }) }); router.push(`/projects/${p.id}/board`); }
    catch (err) { toast({ message: err instanceof Error ? err.message : "Couldn't create the project" }); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="flex gap-2">
      <input name="name" required maxLength={100} placeholder="New project name" className={inputCls} />
      <button disabled={busy} className={`${btnCls} shrink-0`}>Create project</button>
    </form>
  );
}
