export default function Slide07RevenueCalculator() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_#FF6B00_0%,_transparent_40%)] opacity-10" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Calculator</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">Revenue Calculator</h2>
        <p className="mt-[1vh] text-[1.8vw] text-muted">Off Peak: 12 PM – 4 PM</p>
        <div className="mt-[3vh] flex-1 flex items-center justify-center">
          <div className="grid grid-cols-3 gap-[2vw] w-full max-w-[80vw]">
            <div className="bg-card/80 backdrop-blur-md rounded-[1.5vw] p-[2vw] text-center border border-white/10 flex flex-col justify-center">
              <p className="text-[1.6vw] text-muted">20 Available Slots</p>
            </div>
            <div className="bg-card/80 backdrop-blur-md rounded-[1.5vw] p-[2vw] text-center border border-white/10 flex flex-col justify-center">
              <p className="text-[1.6vw] text-muted">10 Bookings</p>
            </div>
            <div className="bg-card/80 backdrop-blur-md rounded-[1.5vw] p-[2vw] text-center border border-white/10 flex flex-col justify-center">
              <p className="text-[1.6vw] text-muted">Rs 50 Per Booking</p>
            </div>
            <div className="bg-orange/20 backdrop-blur-md rounded-[1.5vw] p-[2vw] text-center border border-orange/30 flex flex-col justify-center">
              <p className="text-[1.6vw] text-orange">Daily</p>
              <p className="font-display font-extrabold text-[3vw] text-white">Rs 500</p>
            </div>
            <div className="bg-orange/20 backdrop-blur-md rounded-[1.5vw] p-[2vw] text-center border border-orange/30 flex flex-col justify-center">
              <p className="text-[1.6vw] text-orange">Monthly</p>
              <p className="font-display font-extrabold text-[3vw] text-white">Rs 15,000</p>
            </div>
            <div className="bg-orange rounded-[1.5vw] p-[2vw] text-center flex flex-col justify-center">
              <p className="text-[1.6vw] text-white/80">Yearly</p>
              <p className="font-display font-extrabold text-[3.5vw] text-white">Rs 1,80,000</p>
            </div>
          </div>
        </div>
        <div className="mt-[2vh] text-center">
          <p className="text-[1.8vw] text-muted">बिना Extra Machine · Extra Staff · Extra Rent</p>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>07 / 18</span>
        </div>
      </div>
    </div>
  );
}
