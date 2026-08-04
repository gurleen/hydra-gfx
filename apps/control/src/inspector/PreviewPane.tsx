export function PreviewPane({ channelId }: { channelId: string }) {
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-md border border-hydra-border bg-[repeating-conic-gradient(#1a1d22_0%_25%,#14171c_0%_50%)] bg-[length:20px_20px]">
      <iframe
        key={channelId}
        title="Preview"
        src={`/render/${channelId}?safe=1`}
        className="h-full w-full border-0"
      />
    </div>
  );
}
