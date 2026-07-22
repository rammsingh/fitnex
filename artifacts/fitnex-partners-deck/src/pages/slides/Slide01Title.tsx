export default function Slide01Title() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_#1E3560_0%,_transparent_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_#FF6B00_0%,_transparent_40%)] opacity-20" />
      <div className="relative z-10 h-full flex flex-col justify-between px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Partner Program</div>
        </div>
        <div className="text-center">
          <h1 className="font-display font-extrabold text-[9vw] leading-[0.95] tracking-tight text-white">FITNEX</h1>
          <div className="mt-[3vh] mx-auto w-[8vw] h-[0.4vh] bg-orange rounded-full" />
          <p className="mt-[4vh] font-body font-semibold text-[2.8vw] text-white/90 text-balance leading-snug">
            आपकी खाली Gym Capacity को Revenue में बदलने का सबसे आसान तरीका
          </p>
          <p className="mt-[2vh] font-display font-bold text-[2vw] text-orange tracking-wide">One Pass. Every Fitness Experience.</p>
        </div>
        <div className="flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>01 / 18</span>
        </div>
      </div>
    </div>
  );
}
