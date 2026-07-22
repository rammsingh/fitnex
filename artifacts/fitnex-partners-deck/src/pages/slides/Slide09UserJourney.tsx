export default function Slide09UserJourney() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-navy font-body text-text">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,_#1E3560_0%,_transparent_50%)]" />
      <div className="relative z-10 h-full flex flex-col px-[6vw] py-[5vh]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.2vw] h-[3.2vw] bg-orange rounded-[0.6vw] flex items-center justify-center text-white font-display font-extrabold text-[2vw]">F</div>
            <span className="font-display font-bold text-[1.6vw] text-white">fitnex.co.in</span>
          </div>
          <div className="bg-orange/20 border border-orange/40 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[1.2vw] tracking-wider text-orange uppercase">Journey</div>
        </div>
        <h2 className="mt-[3vh] font-display font-extrabold text-[3.6vw] tracking-tight text-white">User Journey</h2>
        <div className="mt-[4vh] flex-1 flex flex-col justify-center max-w-[70vw]">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[2.8vw] h-[2.8vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">1</div>
            <p className="text-[2.2vw] text-white">User → Download Fitnex</p>
          </div>
          <div className="ml-[1.4vw] w-[0.2vw] h-[1.5vh] bg-orange/40" />
          <div className="flex items-center gap-[1vw]">
            <div className="w-[2.8vw] h-[2.8vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">2</div>
            <p className="text-[2.2vw] text-white">Nearby Premium Gym</p>
          </div>
          <div className="ml-[1.4vw] w-[0.2vw] h-[1.5vh] bg-orange/40" />
          <div className="flex items-center gap-[1vw]">
            <div className="w-[2.8vw] h-[2.8vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">3</div>
            <p className="text-[2.2vw] text-white">Choose Time Slot</p>
          </div>
          <div className="ml-[1.4vw] w-[0.2vw] h-[1.5vh] bg-orange/40" />
          <div className="flex items-center gap-[1vw]">
            <div className="w-[2.8vw] h-[2.8vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">4</div>
            <p className="text-[2.2vw] text-white">Pay Online</p>
          </div>
          <div className="ml-[1.4vw] w-[0.2vw] h-[1.5vh] bg-orange/40" />
          <div className="flex items-center gap-[1vw]">
            <div className="w-[2.8vw] h-[2.8vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">5</div>
            <p className="text-[2.2vw] text-white">QR Check-in</p>
          </div>
          <div className="ml-[1.4vw] w-[0.2vw] h-[1.5vh] bg-orange/40" />
          <div className="flex items-center gap-[1vw]">
            <div className="w-[2.8vw] h-[2.8vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">6</div>
            <p className="text-[2.2vw] text-white">Workout</p>
          </div>
          <div className="ml-[1.4vw] w-[0.2vw] h-[1.5vh] bg-orange/40" />
          <div className="flex items-center gap-[1vw]">
            <div className="w-[2.8vw] h-[2.8vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">7</div>
            <p className="text-[2.2vw] text-white">Review</p>
          </div>
          <div className="ml-[1.4vw] w-[0.2vw] h-[1.5vh] bg-orange/40" />
          <div className="flex items-center gap-[1vw]">
            <div className="w-[2.8vw] h-[2.8vw] rounded-full bg-orange flex items-center justify-center text-white font-display font-bold text-[1.4vw]">8</div>
            <p className="text-[2.2vw] text-white font-semibold">Membership Purchase</p>
          </div>
        </div>
        <div className="mt-[2vh] flex items-center justify-between text-[1.4vw] text-muted">
          <span>www.fitnex.co.in</span>
          <span>09 / 18</span>
        </div>
      </div>
    </div>
  );
}
