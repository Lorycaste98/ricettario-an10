"use client";

import { useState } from "react";
import type { GuestSheet } from "@/lib/menu-guest-card";
import { GuestMenuImage, type GuestMenuInfo } from "@/components/menu/GuestMenuSheet";
import { guestBackdrop } from "@/components/menu/guest-themes";

/** PROVA: la scena del link con «Rivedi» e i tre temi */
export function Replay({ menu, sheet }: { menu: GuestMenuInfo; sheet: GuestSheet }) {
  const [run, setRun] = useState(0);
  const btn = { border: "1px solid #c8d3dc", background: "#fff", borderRadius: 10, padding: "8px 12px", fontFamily: "system-ui", fontSize: 14 };
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 60, overflowY: "auto", background: guestBackdrop(sheet.theme) }}>
      <div style={{ display: "flex", gap: 8, padding: 8, flexWrap: "wrap", justifyContent: "center" }}>
        <button type="button" style={btn} onClick={() => setRun((n) => n + 1)}>▶ Rivedi</button>
        <a style={btn} href="?t=natale">Natale</a>
        <a style={btn} href="?t=compleanno">Compleanno</a>
        <a style={btn} href="?t=evento">Evento</a>
      </div>
      <div style={{ display: "flex", justifyContent: "center" }}>
        <GuestMenuImage key={run} menu={menu} sheet={sheet} animate style={{ width: "100%", maxWidth: 440 }} />
      </div>
    </div>
  );
}
