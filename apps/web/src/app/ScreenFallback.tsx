/**
 * Shown while a code-split screen loads.
 *
 * The design's loading spec (UI.LoadingStates) is explicit: linear progress
 * bars and pulse skeletons, never spinners — so this is a linear bar in brand
 * blue, using the keyframe the design system already ships.
 */
export function ScreenFallback() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-live="polite"
      style={{
        minHeight: "100vh",
        background: "var(--bg-page)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "stretch",
      }}
    >
      <div style={{ width: "100%", height: 3, overflow: "hidden", background: "var(--surface-inset)" }}>
        <div
          style={{
            width: "30%",
            height: "100%",
            background: "var(--salis-gradient-r)",
            animation: "salis-linear-progress 1.1s var(--ease) infinite",
          }}
        />
      </div>
      <span
        style={{
          position: "absolute",
          width: 1,
          height: 1,
          overflow: "hidden",
          clip: "rect(0 0 0 0)",
          whiteSpace: "nowrap",
        }}
      >
        Loading
      </span>
    </div>
  );
}
