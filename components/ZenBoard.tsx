"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { BoardState, Tile, NoteTile, ImageTile, ColorTile } from "../lib/types";
import { loadBoard, saveBoard } from "../lib/storage";
import { toPng } from "html-to-image";

function createId() {
  return Math.random().toString(36).slice(2, 10);
}

const DEFAULT_STATE: BoardState = { tiles: [] };

export function ZenBoard() {
  const [state, setState] = useState<BoardState>(() => loadBoard(DEFAULT_STATE));
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    saveBoard(state);
  }, [state]);

  const addNote = useCallback(() => {
    const text = window.prompt("Note text:")?.trim();
    if (!text) return;
    const color = window.prompt("Hex color (e.g. #FFF9C4):", "#FFF9C4") || "#FFF9C4";
    const size = (window.prompt("Size: small | medium | large", "medium") || "medium").toLowerCase();
    const tile: NoteTile = {
      id: createId(),
      type: "note",
      text,
      color,
      size: size === "small" || size === "large" ? (size as any) : "medium",
      createdAt: Date.now()
    };
    setState(s => ({ tiles: [tile, ...s.tiles] }));
  }, []);

  const addImageByUrl = useCallback(() => {
    const url = window.prompt("Image URL:")?.trim();
    if (!url) return;
    const tile: ImageTile = { id: createId(), type: "image", url, createdAt: Date.now() };
    setState(s => ({ tiles: [tile, ...s.tiles] }));
  }, []);

  const addColor = useCallback(() => {
    const color = window.prompt("Hex color (e.g. #B2DFDB):", "#B2DFDB")?.trim();
    if (!color) return;
    const tile: ColorTile = { id: createId(), type: "color", color, createdAt: Date.now() };
    setState(s => ({ tiles: [tile, ...s.tiles] }));
  }, []);

  const removeTile = useCallback((id: string) => {
    setState(s => ({ tiles: s.tiles.filter(t => t.id !== id) }));
  }, []);

  const updateTile = useCallback((updated: Tile) => {
    setState(s => ({ tiles: s.tiles.map(t => (t.id === updated.id ? updated : t)) }));
  }, []);

  const onDragStart = (index: number) => setDragIndex(index);
  const onDragOver = (e: React.DragEvent, overIndex: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === overIndex) return;
    setState(s => {
      const tiles = [...s.tiles];
      const [moved] = tiles.splice(dragIndex, 1);
      tiles.splice(overIndex, 0, moved);
      return { tiles };
    });
    setDragIndex(overIndex);
  };
  const onDragEnd = () => setDragIndex(null);

  const onDropFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const readers = Array.from(files).slice(0, 6).map(file => new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.readAsDataURL(file);
    }));
    const urls = await Promise.all(readers);
    setState(s => ({ tiles: [
      ...urls.map(url => ({ id: createId(), type: "image", url, createdAt: Date.now() } as ImageTile)),
      ...s.tiles
    ]}));
  }, []);

  const handleBoardDrop = (e: React.DragEvent) => {
    e.preventDefault();
    onDropFiles(e.dataTransfer.files);
  };

  const exportPng = useCallback(async () => {
    if (!boardRef.current) return;
    const node = boardRef.current;
    const dataUrl = await toPng(node, { cacheBust: true, pixelRatio: 2, backgroundColor: "#f7f7f5" });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `zen-board-${new Date().toISOString().slice(0,10)}.png`;
    a.click();
  }, []);

  const clearBoard = useCallback(() => {
    if (confirm("Clear all tiles?")) setState({ tiles: [] });
  }, []);

  const editTile = useCallback((tile: Tile) => {
    if (tile.type === "note") {
      const nextText = window.prompt("Edit note:", tile.text) ?? tile.text;
      const nextColor = window.prompt("Hex color:", tile.color) ?? tile.color;
      const nextSize = (window.prompt("Size: small | medium | large", tile.size) ?? tile.size) as any;
      updateTile({ ...tile, text: nextText, color: nextColor, size: ["small","medium","large"].includes(nextSize) ? nextSize : tile.size });
    } else if (tile.type === "image") {
      const nextUrl = window.prompt("Image URL:", tile.url) ?? tile.url;
      updateTile({ ...tile, url: nextUrl });
    } else if (tile.type === "color") {
      const nextColor = window.prompt("Hex color:", tile.color) ?? tile.color;
      updateTile({ ...tile, color: nextColor });
    }
  }, [updateTile]);

  const boardHandlers = useMemo(() => ({
    onDragOver: (e: React.DragEvent) => e.preventDefault(),
    onDrop: handleBoardDrop
  }), []);

  return (
    <>
      <div ref={boardRef} className="board" {...boardHandlers}>
        {state.tiles.map((tile, index) => (
          <div
            key={tile.id}
            className="card"
            draggable
            onDragStart={() => onDragStart(index)}
            onDragOver={(e) => onDragOver(e, index)}
            onDragEnd={onDragEnd}
            onDoubleClick={() => editTile(tile)}
            aria-label={`Tile ${index+1}`}
          >
            <div className="actions">
              <button className="icon-btn" aria-label="Delete" onClick={() => removeTile(tile.id)}>?</button>
            </div>
            {tile.type === "note" && (
              <div style={{ background: tile.color }}>
                <div className={`note ${tile.size}`}>{tile.text}</div>
              </div>
            )}
            {tile.type === "image" && (
              <a className="img-wrap" href={tile.url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={tile.url} alt={tile.alt ?? "Image tile"} />
              </a>
            )}
            {tile.type === "color" && (
              <div className="color" style={{ background: (tile as any).color }} />
            )}
          </div>
        ))}
      </div>

      <div className="toolbar">
        <div className="bar">
          <button className="btn" onClick={addNote}>Add note</button>
          <button className="btn" onClick={addImageByUrl}>Add image URL</button>
          <label className="btn" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            Upload images
            <input type="file" accept="image/*" multiple style={{ display: "none" }} onChange={(e) => onDropFiles(e.target.files)} />
          </label>
          <button className="btn" onClick={addColor}>Add color</button>
          <button className="btn" onClick={exportPng}>Export PNG</button>
          <button className="btn" onClick={clearBoard}>Clear</button>
        </div>
      </div>
    </>
  );
}
