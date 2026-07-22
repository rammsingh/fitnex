export default function Slide17GrowTogether() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_#FF6B00_0%,_transparent_35%)] opacity-15" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Partnership</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">Let's Grow Together</h2>
        <div className="mt-[3vh] flex-1 flex flex-col justify-center gap-[2vh] max-w-[68vw]">
          <p className="text-[2.4vw] text-white font-body font-semibold">हम Membership नहीं बेचते।</p>
          <p className="text-[2.4vw] text-orange font-body font-semibold">हम Revenue बढ़़ाते हैं।</p>
          <div className="mt-[2vh] grid grid-cols-2 gap-[1.5vw] max-w-[50vw]">
            <div className="flex items-center gap-[1vw]">
              <div className="w-[1vw] h-[1vw] rounded-full bg-orange" />
              <p className="text-[2vw] text-white">Price आपका</p>
            </div>
            <div className="flex items-center gap-[1vw]">
              <div className="w-[1vw] h-[1vw] rounded-full bg-orange" />
              <p className="text-[2vw] text-white">Time आपका</p>
            </div>
            <div className="flex items-center gap-[1vw]">
              <div className="w-[1vw] h-[1vw] rounded-full bg-orange" />
              <p className="text-[2vw] text-white">Gym आपका</p>
            </div>
            <div className="flex items-center gap-[1vw]">
              <div className="w-[1vw] h-[1vw] rounded-full bg-orange" />
              <p className="text-[2vw] text-white">Revenue आपका</p>
            </div>
            <div className="flex items-center gap-[1vw]">
              <div className="w-[1vw] h-[1vw] rounded-full bg-orange" />
              <p className="text-[2vw] text-white">Technology हमारी</p>
            </div>
            <div className="flex items-center gap-[1vw]">
              <div className="w-[1vw] h-[1vw] rounded-full bg-orange" />
              <p className="text-[2vw] text-white">Customers हमारे</p>
            </div>
          </div>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>17 / 18</span>
        </div>
      </div>
    </div>
  );
}
