export function Ambient({ warm = false }: { warm?: boolean }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[#09090B]" />
      <div
        className={
          warm
            ? "absolute left-1/2 top-[-420px] h-[620px] w-[1020px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(249,115,22,0.18),transparent_66%)]"
            : "absolute left-1/2 top-[-460px] h-[600px] w-[980px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(249,115,22,0.12),transparent_66%)]"
        }
      />
      <div className="dot-field absolute inset-0 opacity-70" />
      <div className="top-rule absolute inset-x-0 top-0 h-px" />
    </div>
  );
}
