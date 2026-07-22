export default function GettingStarted() {
  return (
    <div className="w-screen h-screen overflow-hidden relative bg-bg font-body text-text">
      <div className="absolute -top-[14vh] -right-[10vw] w-[36vw] h-[36vw] rounded-full bg-lilac/70" />
      <div className="absolute -bottom-[14vh] -left-[8vw] w-[32vw] h-[32vw] rounded-full bg-sand" />
      <div className="absolute top-[56vh] right-[8vw] w-[5vw] h-[15vw] bg-sky rounded-[3vw] -rotate-[16deg]" />
      <div className="relative z-10 mx-[6vw] my-[8vh] h-[84vh] bg-white/50 backdrop-blur-md rounded-[2vw] px-[4vw] py-[5vh] flex flex-col">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-[1vw]">
            <div className="w-[3.6vw] h-[3.6vw] bg-primary rounded-[0.9vw] flex items-center justify-center text-white font-display font-extrabold text-[3vw]">F</div>
            <span className="font-display font-bold text-[2.2vw] text-primary">fitnex.co.in</span>
          </div>
          <div className="bg-lilac/60 rounded-full px-[1.6vw] py-[0.8vh] font-display font-bold text-[2.2vw] tracking-wider text-primary uppercase">Onboarding</div>
        </div>
        <h2 className="mt-[4vh] font-display font-extrabold text-[4.2vw] tracking-tight text-primary">Getting Started</h2>
        <div className="mt-[4vh] flex flex-col gap-[3vh] flex-1 max-w-[70vw]">
          <div className="flex items-center gap-[2vw] bg-sand/70 rounded-[1.5vw] px-[2vw] py-[2.2vh]">
            <div className="w-[3.8vw] h-[3.8vw] rounded-full bg-primary text-white font-display font-extrabold text-[3vw] flex items-center justify-center shrink-0">1</div>
            <p className="text-[3vw] leading-snug text-primary text-pretty">Register as a partner and list your facility</p>
          </div>
          <div className="flex items-center gap-[2vw] bg-sky/60 rounded-[1.5vw] px-[2vw] py-[2.2vh]">
            <div className="w-[3.8vw] h-[3.8vw] rounded-full bg-primary text-white font-display font-extrabold text-[3vw] flex items-center justify-center shrink-0">2</div>
            <p className="text-[3vw] leading-snug text-primary text-pretty">Set your slots, capacity, and credit pricing</p>
          </div>
          <div className="flex items-center gap-[2vw] bg-peach/60 rounded-[1.5vw] px-[2vw] py-[2.2vh]">
            <div className="w-[3.8vw] h-[3.8vw] rounded-full bg-primary text-white font-display font-extrabold text-[3vw] flex items-center justify-center shrink-0">3</div>
            <p className="text-[3vw] leading-snug text-primary text-pretty">Start receiving bookings and track earnings</p>
          </div>
        </div>
        <div className="mt-[3vh] flex items-center justify-between text-[2.2vw] text-muted">
          <span>RKS Global AI Consulting Pvt. Ltd.</span>
          <span>07 / 08</span>
        </div>
      </div>
    </div>
  );
}
