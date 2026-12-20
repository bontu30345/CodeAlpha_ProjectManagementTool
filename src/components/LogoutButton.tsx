"use client";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client-api";
import { ghostCls } from "./ui";
export default function LogoutButton() {
  const router = useRouter();
  return <button className={ghostCls} onClick={async () => { await api("/api/auth/logout", { method: "POST" }).catch(() => {}); router.push("/login"); router.refresh(); }}>Sign out</button>;
}
