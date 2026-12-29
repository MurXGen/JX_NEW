"use client";

/* Screenshots of one trade: look, zoom, add (choose, paste or drop), download, delete. */

import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { ChevronLeft, ChevronRight, ImagePlus } from "lucide-react";
import Window from "@/components/app/Window";
import v from "@/components/app/TradeWindows.module.css";
import ConfirmDialog from "./ConfirmDialog";
import Toast from "./Toast";
import { getFromIndexedDB, saveToIndexedDB } from "@/utils/indexedDB";

const API_BASE = process.env.NEXT_PUBLIC_API_URL;

export default function ImageViewerModal({ open, trade, onClose, onImagesChanged }) {
  const [index, setIndex] = useState(0);
  const [images, setImages] = useState([]);
  const [zoom, setZoom] = useState(false); // true: larger, scroll to look around
  const next = () => setIndex((i) => (i + 1) % images.length);
  const prev = () => setIndex((i) => (i - 1 + images.length) % images.length);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const fileRef = useRef(null);
  const flash = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3000);
  };

  // reset zoom whenever the shown image changes
  useEffect(() => { setZoom(false); }, [index, open]);

  // keyboard: arrows move, + and - zoom
  useEffect(() => {
    if (!open || confirmDelete) return undefined;
    const onKey = (e) => {
      if (e.key === "ArrowRight" && images.length > 1) { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft" && images.length > 1) { e.preventDefault(); prev(); }
      else if (e.key === "+" || e.key === "=") setZoom(true);
      else if (e.key === "-" || e.key === "_") setZoom(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, images.length, index, confirmDelete]);

  useEffect(() => {
    if (open && trade) {
      const urls = (trade.images || [])
        .map((i) => (typeof i === "string" ? { url: i } : i))
        .filter((i) => i.url);
      setImages(urls);
      setIndex(0);
    }
  }, [open, trade]);

  const current = images[index];
  const canCrud = trade?._id && !String(trade._id).startsWith("d");

  const syncIndexedDB = async (tradeId, imgs) => {
    try {
      const userData = (await getFromIndexedDB("user-data")) || {};
      userData.trades = (userData.trades || []).map((t) =>
        t._id === tradeId ? { ...t, images: imgs } : t,
      );
      await saveToIndexedDB("user-data", userData);
    } catch (e) {
      console.error("IndexedDB sync failed:", e);
    }
  };

  const addImage = async (file) => {
    if (!file || !canCrud) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axios.post(`${API_BASE}/api/trades/${trade._id}/images`, fd, {
        withCredentials: true,
      });
      const imgs = res.data.images || [];
      setImages(imgs);
      setIndex(imgs.length - 1);
      await syncIndexedDB(trade._id, imgs);
      onImagesChanged?.(trade._id, imgs);
      flash("success", "Screenshot added");
    } catch (err) {
      flash("danger", err.response?.data?.message || "Could not add the image, try again");
    } finally {
      setBusy(false);
    }
  };

  const deleteImage = async () => {
    if (!current || !canCrud) return;
    setBusy(true);
    try {
      const res = await axios.delete(`${API_BASE}/api/trades/${trade._id}/images`, {
        withCredentials: true,
        data: { url: current.url },
      });
      const imgs = res.data.images || [];
      setImages(imgs);
      setIndex((i) => Math.max(0, Math.min(i, imgs.length - 1)));
      await syncIndexedDB(trade._id, imgs);
      onImagesChanged?.(trade._id, imgs);
      setConfirmDelete(false);
      flash("success", "Screenshot deleted");
    } catch (err) {
      flash("danger", err.response?.data?.message || "Could not delete the image, try again");
    } finally {
      setBusy(false);
    }
  };

  // drop or paste an image straight into the viewer
  const [dragOver, setDragOver] = useState(false);
  const full = images.length >= 4;
  useEffect(() => {
    if (!open || !canCrud) return undefined;
    const onPaste = (e) => {
      const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
      if (file && !busy && images.length < 4) { e.preventDefault(); addImage(file); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  });
  const dropProps = canCrud && !full ? {
    onDragOver: (e) => { e.preventDefault(); setDragOver(true); },
    onDragLeave: () => setDragOver(false),
    onDrop: (e) => {
      e.preventDefault(); setDragOver(false);
      const file = [...(e.dataTransfer?.files || [])].find((f) => f.type.startsWith("image/"));
      if (file && !busy) addImage(file);
    },
  } : {};

  const download = () => {
    if (!current) return;
    const a = document.createElement("a");
    a.href = current.url;
    a.download = current.url.split("/").pop() || "screenshot.png";
    a.target = "_blank";
    a.click();
  };

  const touch = useRef(null);
  return (
    <>
      <Window
        open={!!open} onClose={onClose} size="lg" z={1400} title={`${trade?.symbol || "Trade"} screenshots`} sub={images.length ? `${index + 1} of ${images.length}` : undefined}
        foot={current && (
          <>
            {canCrud && <button type="button" className={`st-btn st-btn--sm ${v.bad}`} onClick={() => setConfirmDelete(true)} disabled={busy}>Delete</button>}
            <span className={v.gap} />
            <button type="button" className="st-btn st-btn--sm" onClick={download}>Download</button>
            {canCrud && <button type="button" className="st-btn st-btn--sm" onClick={() => fileRef.current?.click()} disabled={busy || full}>{busy ? "Working…" : full ? "4 of 4 added" : "Add another"}</button>}
          </>
        )}
      >
        <Toast toast={toast} />
        {canCrud && <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { addImage(e.target.files?.[0]); e.target.value = ""; }} />}
        <div className={v.stage} data-over={dragOver || undefined} data-empty={!current || undefined} {...dropProps}>
          {current ? (
            <>
              <button
                type="button" className={v.photo} data-zoom={zoom || undefined} aria-label={zoom ? "Zoom out" : "Zoom in"} onClick={() => setZoom((z) => !z)}
                onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
                onTouchEnd={(e) => {
                  const d = e.changedTouches[0].clientX - touch.current;
                  if (!zoom && images.length > 1 && Math.abs(d) > 50) { e.preventDefault(); (d < 0 ? next : prev)(); }
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={current.url} alt={`Screenshot ${index + 1}`} draggable={false} />
              </button>
              {images.length > 1 && (
                <>
                  <button type="button" className={v.arrow} data-side="left" onClick={prev} aria-label="Previous screenshot"><ChevronLeft size={22} aria-hidden="true" /></button>
                  <button type="button" className={v.arrow} data-side="right" onClick={next} aria-label="Next screenshot"><ChevronRight size={22} aria-hidden="true" /></button>
                </>
              )}
            </>
          ) : canCrud ? (
            <button type="button" className={v.drop} onClick={() => fileRef.current?.click()} disabled={busy}>
              <ImagePlus size={26} aria-hidden="true" />
              <b>{busy ? "Uploading…" : "Choose a screenshot"}</b>
              <span>Or drop one here, or paste it. Up to 4 for each trade.</span>
            </button>
          ) : <p>There are no screenshots on this trade.</p>}
        </div>
        {images.length > 1 && (
          <div className={v.strip}>
            {images.map((img, i) => (
              <button key={img.url} type="button" aria-label={`Screenshot ${i + 1}`} aria-pressed={i === index} onClick={() => setIndex(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={img.url} alt="" loading="lazy" />
              </button>
            ))}
          </div>
        )}
      </Window>
      <ConfirmDialog
        open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={deleteImage} loading={busy} variant="danger"
        title="Delete this screenshot?" message="It is removed from the trade for good. This cannot be undone." confirmLabel="Delete"
      />
    </>
  );
}
