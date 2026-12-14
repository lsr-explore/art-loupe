// Inline static sample images so the SVG also works offline.
export const serializeSheet = async (source: SVGSVGElement) => {
  const svg = source.cloneNode(true) as SVGSVGElement;
  await Promise.all(
    Array.from(svg.querySelectorAll('image'), async (image) => {
      const path = image.getAttribute('href');
      if (!path?.startsWith('/worksheets/')) return;
      const response = await fetch(path);
      if (!response.ok) throw new Error('Sample image unavailable');
      const blob = await response.blob();
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
      });
      image.setAttribute('href', data);
    }),
  );
  return new XMLSerializer().serializeToString(svg);
};
