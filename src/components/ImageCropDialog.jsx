import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Slider,
  Typography,
} from "@mui/material";
import { FiCrop, FiZoomIn } from "react-icons/fi";

const VIEWPORT_SIZE = 280;
const DEFAULT_MAX_BYTES = 2 * 1024 * 1024;

const formatFileSize = (bytes) => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
};

const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });

const ImageCropDialog = ({
  open,
  imageSrc,
  fileName = "profile-photo.jpg",
  fileType = "image/jpeg",
  originalSize = 0,
  maxBytes = DEFAULT_MAX_BYTES,
  onClose,
  onCropComplete,
}) => {
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isApplying, setIsApplying] = useState(false);
  const [cropError, setCropError] = useState("");
  const imgRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    if (open) {
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setCropError("");
      setIsApplying(false);
    }
  }, [open, imageSrc]);

  const baseScale =
    naturalSize.width > 0 && naturalSize.height > 0
      ? Math.max(VIEWPORT_SIZE / naturalSize.width, VIEWPORT_SIZE / naturalSize.height)
      : 1;
  const totalScale = baseScale * zoom;
  const displayWidth = naturalSize.width * totalScale;
  const displayHeight = naturalSize.height * totalScale;
  const maxOffsetX = Math.max(0, (displayWidth - VIEWPORT_SIZE) / 2);
  const maxOffsetY = Math.max(0, (displayHeight - VIEWPORT_SIZE) / 2);

  const clampOffset = (x, y, nextMaxX = maxOffsetX, nextMaxY = maxOffsetY) => ({
    x: Math.max(-nextMaxX, Math.min(nextMaxX, x)),
    y: Math.max(-nextMaxY, Math.min(nextMaxY, y)),
  });

  const handleZoomChange = (_event, nextZoom) => {
    const newScale = baseScale * nextZoom;
    const nextMaxX = Math.max(0, (naturalSize.width * newScale - VIEWPORT_SIZE) / 2);
    const nextMaxY = Math.max(0, (naturalSize.height * newScale - VIEWPORT_SIZE) / 2);
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, nextMaxX, nextMaxY));
  };

  const handlePointerDown = (event) => {
    event.preventDefault();
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current) return;
    const dx = event.clientX - dragRef.current.startX;
    const dy = event.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.originX + dx, dragRef.current.originY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleApplyCrop = async () => {
    if (!imgRef.current || naturalSize.width === 0 || naturalSize.height === 0) {
      setCropError("Image is still loading. Please wait a moment.");
      return;
    }

    setIsApplying(true);
    setCropError("");
    try {
      const clamped = clampOffset(offset.x, offset.y);
      const imgLeft = (VIEWPORT_SIZE - displayWidth) / 2 + clamped.x;
      const imgTop = (VIEWPORT_SIZE - displayHeight) / 2 + clamped.y;

      const sx = Math.max(0, -imgLeft / totalScale);
      const sy = Math.max(0, -imgTop / totalScale);
      const sw = Math.min(naturalSize.width - sx, VIEWPORT_SIZE / totalScale);
      const sh = Math.min(naturalSize.height - sy, VIEWPORT_SIZE / totalScale);

      const candidateDimensions = [800, 640, 480, 360];
      const preferredType = fileType === "image/png" ? "image/png" : "image/jpeg";
      let finalBlob = null;
      let finalType = preferredType;
      let previewDataUrl = "";

      for (const targetDim of candidateDimensions) {
        const outputSize = Math.max(300, Math.min(targetDim, Math.round(Math.max(sw, sh))));
        const canvas = document.createElement("canvas");
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas context unavailable.");

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, outputSize, outputSize);
        ctx.drawImage(imgRef.current, sx, sy, sw, sh, 0, 0, outputSize, outputSize);

        if (preferredType === "image/png") {
          const pngBlob = await canvasToBlob(canvas, "image/png");
          if (pngBlob && pngBlob.size <= maxBytes) {
            finalBlob = pngBlob;
            finalType = "image/png";
            previewDataUrl = canvas.toDataURL("image/png");
            break;
          }
        }

        for (const quality of [0.92, 0.84, 0.74, 0.62]) {
          const jpegBlob = await canvasToBlob(canvas, "image/jpeg", quality);
          if (jpegBlob && jpegBlob.size <= maxBytes) {
            finalBlob = jpegBlob;
            finalType = "image/jpeg";
            previewDataUrl = canvas.toDataURL("image/jpeg", quality);
            break;
          }
        }

        if (finalBlob) break;
      }

      if (!finalBlob) {
        throw new Error("Unable to compress cropped photo under 2 MB. Please try a smaller image.");
      }

      const baseName = fileName.replace(/\.[^.]+$/, "") || "profile-photo";
      const extension = finalType === "image/png" ? "png" : "jpg";
      const croppedFile = new File([finalBlob], `${baseName}-cropped.${extension}`, {
        type: finalType,
      });

      onCropComplete(croppedFile, previewDataUrl);
    } catch (error) {
      setCropError(error.message || "Unable to crop image.");
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      disableRestoreFocus
      maxWidth="xs"
      fullWidth
      PaperProps={{ className: "sx-dialog-paper" }}
    >
      <DialogTitle sx={{ fontFamily: "'Manrope', sans-serif", fontWeight: 800, display: "flex", alignItems: "center", gap: 1 }}>
        <FiCrop aria-hidden="true" color="#ff633e" /> Crop & Fit Photo
      </DialogTitle>
      <DialogContent>
        {originalSize > maxBytes && (
          <Alert severity="info" sx={{ mb: 2, borderRadius: "12px", fontSize: 12 }}>
            Selected photo is <strong>{formatFileSize(originalSize)}</strong> (above the 2 MB limit). Crop and confirm to
            automatically optimize it under 2 MB.
          </Alert>
        )}
        {cropError && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: "12px", fontSize: 12 }}>
            {cropError}
          </Alert>
        )}

        <div
          style={{
            position: "relative",
            width: VIEWPORT_SIZE,
            height: VIEWPORT_SIZE,
            margin: "0 auto 16px",
            overflow: "hidden",
            borderRadius: 18,
            background: "#211d1b",
            border: "2px solid rgba(255,99,62,0.45)",
            cursor: "grab",
            touchAction: "none",
            userSelect: "none",
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          {imageSrc && (
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const { naturalWidth, naturalHeight } = e.currentTarget;
                setNaturalSize({ width: naturalWidth, height: naturalHeight });
              }}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: displayWidth || "100%",
                height: displayHeight || "100%",
                maxWidth: "none",
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                pointerEvents: "none",
              }}
            />
          )}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 10,
              borderRadius: "50%",
              border: "2px dashed rgba(255,253,250,0.8)",
              boxShadow: "0 0 0 9999px rgba(33,29,27,0.28)",
              pointerEvents: "none",
            }}
          />
        </div>

        <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "center", mb: 1.5 }}>
          Drag photo to reposition or adjust zoom below
        </Typography>

        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "0 6px" }}>
          <FiZoomIn color="#77716c" aria-hidden="true" />
          <Slider
            aria-label="Zoom cropped photo"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={handleZoomChange}
            sx={{ color: "#ff633e" }}
          />
        </div>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <button type="button" className="sx-pill-btn sx-pill-btn--ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="sx-pill-btn sx-pill-btn--accent"
          disabled={isApplying}
          onClick={handleApplyCrop}
        >
          {isApplying ? "Optimizing..." : "Use Cropped Photo"}
        </button>
      </DialogActions>
    </Dialog>
  );
};

export default ImageCropDialog;
