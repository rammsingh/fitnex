export default function Slide15LaunchOffer() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_#FF6B00_0%,_transparent_40%)] opacity-10" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Launch</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">Launch Offer</h2>
        <p className="mt-[1vh] text-[2vw] text-orange font-body font-semibold">Founding Partner Benefits</p>
        <div className="mt-[4vh] flex-1 flex flex-col justify-center gap-[2.5vh] max-w-[60vw]">
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.2vw] h-[2.2vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.2vw]">✓</div>
            <p className="text-[2.4vw] text-white">Free Listing</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.2vw] h-[2.2vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.2vw]">✓</div>
            <p className="text-[2.4vw] text-white">Zero Setup Fee</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.2vw] h-[2.2vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.2vw]">✓</div>
            <p className="text-[2.4vw] text-white">Priority Support</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.2vw] h-[2.2vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.2vw]">✓</div>
            <p className="text-[2.4vw] text-white">Extra Promotion</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[2.2vw] h-[2.2vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.2vw]">✓</div>
            <p className="text-[2.4vw] text-white">Early Partner Badge</p>
          </div>
        </div>
        <div className="mt-[2vh] bg-orange/20 rounded-[1vw] px-[2vw] py-[1.5vh] border border-orange/40 text-center">
          <p className="font-display font-bold text-[2vw] text-orange">Limited Time</p>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>15 / 18</span>
        </div>
      </div>
    </div>
  );
}
