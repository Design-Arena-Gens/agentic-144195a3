"use client";
import React from "react";
import { ZenBoard } from "../components/ZenBoard";

export default function Page() {
  return (
    <div className="container">
      <div className="header">
        <div>
          <div className="brand">Zen Board</div>
          <div className="subtle">A minimalist board for designers</div>
        </div>
      </div>
      <ZenBoard />
      <div className="footer">Tip: drag to reorder, double-click tiles to edit</div>
    </div>
  );
}
