export default function Slide05DynamicPricing() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_#FF6B00_0%,_transparent_35%)] opacity-15" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Pricing</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">Dynamic Pricing</h2>
        <p className="mt-[1vh] text-[2vw] text-orange font-body font-semibold">Airline जैसा · Hotel जैसा · Uber जैसा</p>
        <p className="mt-[0.5vh] text-[1.8vw] text-muted">अब Gym भी Dynamic Pricing पर चलेगा।</p>
        <div className="mt-[3vh] flex-1 flex items-center">
          <div className="w-full bg-card/80 backdrop-blur-md rounded-[1.5vw] border border-white/10 overflow-hidden">
            <div className="grid grid-cols-4 text-center">
              <div className="py-[2vh] px-[1vw] border-b border-white/10">
                <p className="font-display font-bold text-[1.6vw] text-orange">Time</p>
              </div>
              <div className="py-[2vh] px-[1vw] border-b border-white/10">
                <p className="font-display font-bold text-[1.6vw] text-orange">Price</p>
              </div>
              <div className="py-[2vh] px-[1vw] border-b border-white/10">
                <p className="font-display font-bold text-[1.6vw] text-orange">Time</p>
              </div>
              <div className="py-[2vh] px-[1vw] border-b border-white/10">
                <p className="font-display font-bold text-[1.6vw] text-orange">Price</p>
              </div>
              <div className="py-[2.5vh] px-[1vw] border-b border-white/5">
                <p className="text-[1.8vw] text-white">6 – 10 AM</p>
              </div>
              <div className="py-[2.5vh] px-[1vw] border-b border-white/5">
                <p className="font-display font-bold text-[2vw] text-white">Rs 250</p>
              </div>
              <div className="py-[2.5vh] px-[1vw] border-b border-white/5">
                <p className="text-[1.8vw] text-white">5 – 9 PM</p>
              </div>
              <div className="py-[2.5vh] px-[1vw] border-b border-white/5">
                <p className="font-display font-bold text-[2vw] text-white">Rs 250</p>
              </div>
              <div className="py-[2.5vh] px-[1vw] border-b border-white/5">
                <p className="text-[1.8vw] text-white">10 AM – 4 PM</p>
              </div>
              <div className="py-[2.5vh] px-[1vw] border-b border-white/5">
                <p className="font-display font-bold text-[2vw] text-orange">Rs 50</p>
              </div>
              <div className="py-[2.5vh] px-[1vw] border-b border-white/5">
                <p className="text-[1.8vw] text-white">9 – 11 PM</p>
              </div>
              <div className="py-[2.5vh] px-[1vw] border-b border-white/5">
                <p className="font-display font-bold text-[2vw] text-orange">Rs 75</p>
              </div>
            </div>
          </div>
        </div>
        <div className="mt-[2vh] text-center">
          <p className="text-[2vw] text-orange font-display font-bold">खाली Slot = Lost Revenue</p>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>05 / 18</span>
        </div>
      </div>
    </div>
  );
}
