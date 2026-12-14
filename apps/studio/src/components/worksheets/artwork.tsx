import type { Artwork } from './model';

// Embed each source only once so a downloaded SVG is self-contained and printable.
export const ArtworkDefs = ({ artwork }: { artwork: Artwork }) => (
  <defs>
    {artwork.images.map((image, index) => (
      <image
        key={index}
        id={`worksheet-image-${index}`}
        href={image}
        width={artwork.columns * 100}
        height={artwork.rows * 100}
        preserveAspectRatio="none"
      />
    ))}
    <filter id="worksheet-mono" colorInterpolationFilters="sRGB">
      <feColorMatrix type="saturate" values="0" />
    </filter>
  </defs>
);
export const Illustration = ({
  artwork,
  index,
  mono = false,
}: {
  artwork: Artwork;
  index: number;
  mono?: boolean;
}) => {
  const { rows, columns } = artwork;
  const page = Math.floor(index / (rows * columns));
  const column = index % columns;
  const row = Math.floor(index / columns) % rows;
  const edges = artwork.edges?.[page];
  const left = edges?.vertical[column] ?? column * 100;
  const top = edges?.horizontal[row] ?? row * 100;
  const width = edges ? edges.vertical[column + 1] - left : 100;
  const height = edges ? edges.horizontal[row + 1] - top : 100;
  const scale = 100 / Math.max(width, height);
  return (
    <svg
      x={(100 - width * scale) / 2}
      y={(100 - height * scale) / 2}
      width={width * scale}
      height={height * scale}
      viewBox={`${left} ${top} ${width} ${height}`}
      overflow="hidden"
    >
      {/* Filter the source inside the crop. Filtering the viewport can bleed adjacent cells. */}
      <use href={`#worksheet-image-${page}`} filter={mono ? 'url(#worksheet-mono)' : undefined} />
    </svg>
  );
};
