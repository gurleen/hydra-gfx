export function PreviewPane({ channelId }: { channelId: string }) {
  return (
    <div style={{ position: "relative" }}>
      <div
        style={{
          position: "relative",
          aspectRatio: "16 / 9",
          width: "100%",
          overflow: "hidden",
          background: "#030405",
          border: "1px solid var(--tally-pvw-dim)",
          borderRadius: "var(--radius-1)",
          boxShadow: "var(--inset-well)",
          backgroundImage:
            "repeating-conic-gradient(#14171c 0% 25%, #0c0f12 0% 50%)",
          backgroundSize: "20px 20px",
        }}
      >
        <iframe key={channelId} title="Preview" src={`/render/${channelId}?safe=1`} style={{ height: "100%", width: "100%", border: 0 }} />
        <span
          style={{
            position: "absolute",
            top: 4,
            left: 6,
            fontSize: "var(--fs-10)",
            fontWeight: 700,
            letterSpacing: "var(--label-tracking-wide)",
            textTransform: "uppercase",
            color: "var(--tally-pvw)",
            fontFamily: "var(--font-mono)",
            pointerEvents: "none",
          }}
        >
          PVW
        </span>
      </div>
    </div>
  );
}
