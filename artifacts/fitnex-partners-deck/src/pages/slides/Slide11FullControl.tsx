export default function Slide11FullControl() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_#FF6B00_0%,_transparent_35%)] opacity-10" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Control</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">आपके पास पूरा Control</h2>
        <p className="mt-[1vh] text-[2vw] text-orange font-body font-semibold">आप Decide करेंगे</p>
        <div className="mt-[3vh] flex-1 flex flex-col justify-center gap-[2vh] max-w-[72vw]">
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[1.2vw] h-[1.2vw] rounded-full bg-orange" />
            <p className="text-[2.2vw] text-white">कौन सा Time Slot खुलेगा</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[1.2vw] h-[1.2vw] rounded-full bg-orange" />
            <p className="text-[2.2vw] text-white">कितने User आएंगे</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[1.2vw] h-[1.2vw] rounded-full bg-orange" />
            <p className="text-[2.2vw] text-white">कितनी Price होगी</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[1.2vw] h-[1.2vw] rounded-full bg-orange" />
            <p className="text-[2.2vw] text-white">Recurring Weekly Schedule</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[1.2vw] h-[1.2vw] rounded-full bg-orange" />
            <p className="text-[2.2vw] text-white">Festival Pricing</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[1.2vw] h-[1.2vw] rounded-full bg-orange" />
            <p className="text-[2.2vw] text-white">Holiday Pricing</p>
          </div>
          <div className="flex items-center gap-[1.5vw]">
            <div className="w-[1.2vw] h-[1.2vw] rounded-full bg-orange" />
            <p className="text-[2.2vw] text-white">Peak Pricing</p>
          </div>
        </div>
        <div className="mt-[2vh] bg-card/60 rounded-[1vw] px-[2vw] py-[1.5vh] border-l-[0.4vw] border-orange">
          <p className="text-[1.8vw] text-white/80">किसी भी Slot में Availability = Zero भी कर सकते हैं।</p>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>11 / 18</span>
        </div>
      </div>
    </div>
  );
}
