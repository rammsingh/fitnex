export default function Slide12MarketingFree() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_#1E3560_0%,_transparent_50%)]" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Marketing</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">Marketing Free</h2>
        <p className="mt-[1vh] text-[2vw] text-orange font-body font-semibold">Fitnex करेगा</p>
        <div className="mt-[3vh] flex-1 grid grid-cols-3 gap-[1.5vw]">
          <div className="bg-card/80 backdrop-blur-md rounded-[1vw] p-[1.5vw] flex flex-col justify-center border border-white/5">
            <p className="text-[1.8vw] text-white">Google Search</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1vw] p-[1.5vw] flex flex-col justify-center border border-white/5">
            <p className="text-[1.8vw] text-white">Nearby Discovery</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1vw] p-[1.5vw] flex flex-col justify-center border border-white/5">
            <p className="text-[1.8vw] text-white">App Promotion</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1vw] p-[1.5vw] flex flex-col justify-center border border-white/5">
            <p className="text-[1.8vw] text-white">Notification</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1vw] p-[1.5vw] flex flex-col justify-center border border-white/5">
            <p className="text-[1.8vw] text-white">Offers</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1vw] p-[1.5vw] flex flex-col justify-center border border-white/5">
            <p className="text-[1.8vw] text-white">Referral</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1vw] p-[1.5vw] flex flex-col justify-center border border-white/5">
            <p className="text-[1.8vw] text-white">AI Recommendation</p>
          </div>
          <div className="bg-card/80 backdrop-blur-md rounded-[1vw] p-[1.5vw] flex flex-col justify-center border border-white/5">
            <p className="text-[1.8vw] text-white">Customer Reviews</p>
          </div>
        </div>
        <div className="mt-[2vh] flex items-center justify-center gap-[4vw]">
          <div className="text-center">
            <p className="font-display font-extrabold text-[3vw] text-orange">कम</p>
            <p className="text-[1.6vw] text-muted">Marketing Cost</p>
          </div>
          <div className="w-[0.2vw] h-[4vh] bg-white/20" />
          <div className="text-center">
            <p className="font-display font-extrabold text-[3vw] text-white">ज्यादा</p>
            <p className="text-[1.6vw] text-muted">Revenue</p>
          </div>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>12 / 18</span>
        </div>
      </div>
    </div>
  );
}
