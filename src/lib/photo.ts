async function drawSmaller(file: File, longestSide: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, longestSide / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const context = canvas.getContext("2d");
    if (!context || !canvas.width || !canvas.height) throw new Error("Could not read the picture");
    context.fillStyle = "#fff"; // see-through pictures get a white background
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Shrinks a chosen picture in the browser and returns it as a JPEG data URL. */
export async function shrinkPhoto(file: File): Promise<string> {
  return (await drawSmaller(file, 900)).toDataURL("image/jpeg", 0.86);
}

/** Shrinks a chosen picture to a JPEG ready to upload. This also drops hidden details such as location. */
export async function shrinkForUpload(file: File, longestSide: number): Promise<Blob> {
  const canvas = await drawSmaller(file, longestSide);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.84));
  if (!blob) throw new Error("Could not read the picture");
  return blob;
}
