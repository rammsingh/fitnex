export default function Slide04Solution() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_#1E3560_0%,_transparent_50%)]" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Solution</div>
        </div>
        <div className="mt-[3vh]">
          <p className="font-body font-semibold text-[2vw] text-muted">हम Membership नहीं बेचते।</p>
          <h2 className="mt-[1vh] font-display font-extrabold text-[3.8vw] tracking-tight text-orange text-balance">हम आपकी खाली Capacity बेचते हैं।</h2>
        </div>
        <div className="mt-[3vh] flex flex-col gap-[2vh] flex-1 justify-center max-w-[68vw]">
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.5vw] h-[2.5vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">1</div>
            <p className="text-[2.2vw] text-white">Gym Owner → Time Slot बनाता है</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.5vw] h-[2.5vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">2</div>
            <p className="text-[2.2vw] text-white">Price तय करता है</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.5vw] h-[2.5vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">3</div>
            <p className="text-[2.2vw] text-white">Capacity तय करता है</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.5vw] h-[2.5vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">4</div>
            <p className="text-[2.2vw] text-white">Fitnex User भेजता है</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.5vw] h-[2.5vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">5</div>
            <p className="text-[2.2vw] text-white font-semibold">Revenue आपके Account में</p>
          </div>
        </div>
        <div className="mt-[2vh] bg-card/60 rounded-[1vw] px-[2vw] py-[1.5vh] border border-orange/20">
          <p className="text-[1.6vw] text-white/80 font-body font-semibold">पूरा Control: Price · Capacity · Time · Availability · Offers</p>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>04 / 18</span>
        </div>
      </div>
    </div>
  );
}
