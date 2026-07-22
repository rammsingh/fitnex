export default function StartToday() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute -top-[20vh] -left-[8vw] w-[44vw] h-[44vw] rounded-full bg-peach/70" />
      <div className="absolute -bottom-[16vh] -right-[8vw] w-[40vw] h-[40vw] rounded-full bg-sky/70" />
      <div className="absolute top-[18vh] right-[18vw] w-[6vw] h-[18vw] bg-sand rounded-[3.5vw] rotate-[20deg]" />
      <div className="absolute bottom-[24vh] left-[14vw] w-[4vw] h-[4vw] bg-lilac rounded-full" />
      <div className="relative z-10 mx-[6vw] my-[8vh] h-[84vh] bg-white/50 backdrop-blur-md rounded-[2vw] px-[4vw] py-[5vh] flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.6vw] h-[3.6vw] bg-primary rounded-[0.9vw] flex items-center justify-center text-white font-display font-extrabold text-[3vw]">F</div>
            <span className="font-display font-bold text-[2.2vw] text-primary">fitnex.co.in</span>
          </div>
          <div className="bg-peach/60 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[2.2vw] tracking-wider text-primary uppercase">Get Started</div>
        </div>
        <div className="text-center">
          <h2 className="font-display font-extrabold text-[6.5vw] tracking-tight text-primary">Start Today</h2>
          <p className="mt-[3vh] font-display font-bold text-[3.4vw] text-primary/90">fitnex.co.in</p>
          <p className="mt-[2vh] text-[3vw] text-muted text-pretty">Sign up with your phone number and get 100 free credits.</p>
        </div>
        <div className="flex items-center justify-between text-[2.2vw] text-muted">
          <span>fitnex.co.in</span>
          <span>08 / 08</span>
        </div>
      </div>
    </div>
  );
}
